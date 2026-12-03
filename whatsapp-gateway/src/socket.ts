import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  type WAVersion,
  type WASocket,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import pino from "pino";
import QRCode from "qrcode";
import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";
import { loadSupabaseAuthState, clearAuthState } from "./auth-state.js";

/**
 * The WhatsApp connection, and the rules for keeping it up.
 *
 * Reconnecting is the whole job here, and it is the part that gets a number
 * banned when done naively. Two rules matter:
 *
 *   - Never reconnect after a loggedOut. Those credentials are dead; retrying
 *     with them is a stream of failed authentications from one number, which is
 *     indistinguishable from an attack. The session is cleared and a human is
 *     asked to re-pair.
 *   - Back off. A tight retry loop against a WhatsApp outage looks the same
 *     way. Delay grows to a cap, so a long outage costs a handful of attempts
 *     rather than thousands.
 */

const logger = pino({ level: env.logLevel });

const supabase = createClient(env.supabaseUrl, env.supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Connection = "open" | "connecting" | "closed" | "qr";

type GatewayState = {
  sock: WASocket | null;
  connection: Connection;
  jid: string | null;
  /** The same account's anonymous id. Groups may address participants by LID
   *  rather than phone number -- see GroupMetadata.addressingMode -- and in
   *  those groups our phone JID appears nowhere in the participant list. */
  lid: string | null;
  lastError: string | null;
  reconnectCount: number;
  /** Data-URL PNG of the current pairing QR, when one is outstanding. Held in
   *  memory only: it is short-lived by design, and a QR that outlives its own
   *  validity in a database row is a way to pair the school's number to the
   *  wrong device. */
  qr: string | null;
  /** Set once a logged-out state is seen, so the supervisor stops trying and
   *  the health check can say "needs a human" rather than "reconnecting". */
  needsPairing: boolean;
};

export const state: GatewayState = {
  sock: null,
  connection: "closed",
  jid: null,
  lid: null,
  lastError: null,
  reconnectCount: 0,
  qr: null,
  needsPairing: false,
};

/** Mirrors in-process state to the row the scheduled check reads.
 *  Best-effort: a failure to report is not a reason to drop a working socket,
 *  so it is logged and swallowed. Staleness of last_seen_at is what the check
 *  ultimately relies on, and that is unaffected. */
async function report(): Promise<void> {
  try {
    const { error } = await supabase.from("whatsapp_gateway_status").upsert(
      {
        id: true,
        connection: state.connection,
        jid: state.jid,
        last_seen_at: new Date().toISOString(),
        last_error: state.lastError,
        reconnect_count: state.reconnectCount,
      },
      { onConflict: "id" },
    );
    if (error) logger.warn({ err: error.message }, "status report failed");
  } catch (err) {
    logger.warn({ err }, "status report threw");
  }
}

export const reportStatus = report;

/** Exponential backoff, capped at five minutes. */
function backoffMs(attempt: number): number {
  return Math.min(5 * 60_000, 2_000 * 2 ** Math.min(attempt, 8));
}

/**
 * The WhatsApp Web version to announce, looked up afresh on every connect.
 *
 * WhatsApp retires old client versions without notice, and a retired version
 * is refused at the door with a bare "Connection Failure" (status 405) on
 * every attempt -- the session is fine, the number is fine, and nothing
 * recovers until the version changes. The one compiled into the library goes
 * stale the day WhatsApp moves on; asking the Baileys repository for the
 * current one means the next retirement heals itself on the next reconnect
 * instead of waiting for a redeploy. (1 Dec 2026: rc14's 2.3000.1043857760
 * was retired and the line was down for two days.)
 *
 * Bounded by a timeout and falling back to the bundled version, so GitHub
 * being slow or down can never stop us connecting.
 */
async function waVersion(): Promise<WAVersion | undefined> {
  try {
    const result = await Promise.race([
      fetchLatestBaileysVersion(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timed out")), 10_000),
      ),
    ]);
    if (!result.isLatest) {
      logger.warn({ version: result.version }, "latest WA version unavailable -- using bundled");
    }
    return result.version;
  } catch (err) {
    logger.warn({ err }, "WA version lookup failed -- using bundled");
    return undefined;
  }
}

export async function connect(): Promise<void> {
  const { state: authState, saveCreds } = await loadSupabaseAuthState(supabase);

  state.connection = "connecting";
  await report();

  const version = await waVersion();
  logger.info({ version }, "connecting");

  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: {
      creds: authState.creds,
      // Signal keys are read repeatedly while decrypting a conversation.
      // Without this cache every read is a Supabase round trip, which turns
      // normal traffic into a latency problem and a quota problem at once.
      keys: makeCacheableSignalKeyStore(authState.keys, logger),
    },
    logger,
    // The pairing QR is served over HTTP instead, so it can be scanned from
    // wherever the phone is rather than from a Render log tail.
    printQRInTerminal: false,
    browser: [env.deviceName, "Chrome", "1.0.0"],
    // Baileys gives the first QR 60 seconds and every one after it only 20,
    // then gives up with "QR refs attempts ended" and needs a restart. Twenty
    // seconds is not enough for a person who is opening a link, unlocking a
    // phone and finding Linked devices, so the window closes while they are
    // still walking towards it. Two minutes per code makes pairing something
    // you do rather than something you race.
    qrTimeout: 120_000,
    // Nothing here reads chat history, and syncing it on every reconnect costs
    // minutes of bandwidth and a large memory spike for no benefit.
    syncFullHistory: false,
    markOnlineOnConnect: false,
  });

  state.sock = sock;

  sock.ev.on("creds.update", saveCreds);

  /**
   * Forward what people say to us.
   *
   * Four things are dropped before anything is forwarded, and each of them
   * would otherwise cause real trouble:
   *
   *  - our own messages, or the gateway answers itself forever;
   *  - group messages, because a reply would go to seventy-seven people and
   *    because nobody in a group is addressing the school in particular;
   *  - anything without plain text -- a photo, a sticker, a voice note -- which
   *    the router has no way to read;
   *  - anything older than five minutes, because reconnecting replays history
   *    and a week-old "stop" should not be acted on now.
   *
   * The forward is fire-and-forget. A webhook that is slow or down must not
   * hold up the socket, and the inbound log is not worth dropping a connection
   * over.
   */
  sock.ev.on("messages.upsert", ({ messages, type }) => {
    // 'append' is history being replayed; only 'notify' is live traffic.
    if (type !== "notify") return;

    for (const message of messages) {
      const from = message.key?.remoteJid;
      if (!from || message.key?.fromMe) continue;
      if (from.endsWith("@g.us") || from.endsWith("@broadcast")) continue;

      const text =
        message.message?.conversation ??
        message.message?.extendedTextMessage?.text ??
        null;
      if (!text) continue;

      const sentAt = Number(message.messageTimestamp ?? 0) * 1000;
      if (sentAt && Date.now() - sentAt > 5 * 60_000) continue;

      // WhatsApp now addresses most chats by LID -- an anonymous id that is
      // nothing like the person's number -- so the phone number has to be
      // resolved before anyone can be recognised. The key usually carries it
      // as the alternate address; where it does not, the mapping store knows.
      resolvePhoneJid(sock, from, message.key?.remoteJidAlt)
        .then((phoneJid) => forwardInbound(from, text, phoneJid))
        .catch((err) => logger.warn({ err }, "forwarding inbound message failed"));
    }
  });

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      state.qr = await QRCode.toDataURL(qr);
      state.connection = "qr";
      state.needsPairing = true;
      logger.warn("pairing QR issued -- scan it at GET /qr");
      await report();
    }

    if (connection === "open") {
      state.connection = "open";
      state.jid = sock.user?.id ?? null;
      state.lid = sock.user?.lid ?? null;
      state.lastError = null;
      state.qr = null;
      state.needsPairing = false;
      // Reset only on a *successful* open. Resetting on each attempt would
      // defeat the backoff and produce the tight loop it exists to prevent.
      state.reconnectCount = 0;
      logger.info({ jid: state.jid }, "connected");
      await report();
    }

    if (connection === "close") {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;

      state.connection = "closed";
      // The status code is the only thing that tells the failures apart --
      // "Connection Failure" is the same text for a retired client version
      // (405), a restricted number (403) and a server hiccup (500) -- so it
      // goes into the error the health email quotes.
      state.lastError = lastDisconnect?.error?.message
        ? `${lastDisconnect.error.message} (status ${statusCode ?? "unknown"})`
        : `closed with status ${statusCode}`;
      logger.error({ statusCode, loggedOut }, "connection closed");

      if (loggedOut) {
        // The pairing was revoked -- from the phone, or by WhatsApp. These
        // credentials are dead, so they go.
        //
        // But we must still reconnect, which is the opposite of what it looks
        // like. Reconnecting with the *old* credentials would be a stream of
        // failed authentications; reconnecting with none asks WhatsApp for a
        // fresh QR, and a QR is the only thing that can fix this. Stopping
        // here left the gateway reporting "needs pairing" with no code for
        // anybody to scan, recoverable only by restarting the process by hand.
        state.needsPairing = true;
        state.connection = "connecting";
        state.qr = null;
        await clearAuthState(supabase).catch((err) =>
          logger.error({ err }, "failed to clear revoked session"),
        );
        await report();

        // Backed off like any other reconnect, so an unattended gateway offers
        // a fresh code every few minutes rather than hammering the server.
        state.reconnectCount += 1;
        const pairingDelay = backoffMs(state.reconnectCount);
        logger.warn({ pairingDelay }, "session revoked -- asking for a new QR");
        setTimeout(() => {
          connect().catch((err) => logger.error({ err }, "re-pair reconnect failed"));
        }, pairingDelay);
        return;
      }

      state.reconnectCount += 1;
      const delay = backoffMs(state.reconnectCount);
      await report();
      logger.info({ delay, attempt: state.reconnectCount }, "reconnecting");
      setTimeout(() => {
        connect().catch((err) => logger.error({ err }, "reconnect failed"));
      }, delay);
    }
  });
}

/**
 * Hand an incoming message to Supabase, which decides what to do with it.
 *
 * The gateway deliberately knows nothing about commands or students. It is a
 * wire: it carries words in both directions and holds no rules, so the rules
 * stay in one place with the data they need.
 */
/**
 * The phone-number address behind a LID, where one can be found.
 *
 * WhatsApp has moved to addressing people by LID -- an identifier deliberately
 * unrelated to their number -- so "who is this" can no longer be answered by
 * looking at the address. Two sources, in order of reliability: the alternate
 * address the message itself carries, and then the mapping the library builds
 * as it goes.
 *
 * Returning null is a normal outcome, not a failure. An unknown sender is
 * answered as a member of the public, which is the right answer when we cannot
 * tell who they are.
 */
async function resolvePhoneJid(
  sock: WASocket,
  from: string,
  alt: string | null | undefined,
): Promise<string | null> {
  if (from.endsWith("@s.whatsapp.net")) return from;
  if (alt?.endsWith("@s.whatsapp.net")) return alt;
  if (!from.endsWith("@lid")) return null;
  try {
    return (await sock.signalRepository.lidMapping.getPNForLID(from)) ?? null;
  } catch {
    return null;
  }
}

async function forwardInbound(
  from: string,
  text: string,
  phoneJid: string | null,
): Promise<void> {
  const response = await fetch(
    `${env.supabaseUrl.replace(/\/$/, "")}/functions/v1/whatsapp-inbound`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // The same secret that guards /send. Without it anyone who found the
        // endpoint could put words into a student's mouth.
        "x-gateway-secret": env.gatewaySecret,
      },
      body: JSON.stringify({ from, text, phone_jid: phoneJid }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!response.ok) {
    logger.warn({ status: response.status }, "inbound webhook rejected the message");
  }
}

/** True only when a send can actually succeed. */
export function canSend(): boolean {
  return state.connection === "open" && state.sock !== null;
}
