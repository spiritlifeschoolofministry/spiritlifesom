/**
 * The rules for talking to Seraphmedia, kept free of Deno APIs so they are
 * tested (`src/test/seraphmedia-webhook.test.ts`).
 * Docs: https://www.seraphmedia.com.ng/developers#webhooks
 */

/** The school's channel. The Live page has the same slug in src/lib/seraphmedia.ts. */
export const CHANNEL = "p-30c873a5e5";
export const REPLAYS_API = `https://www.seraphmedia.com.ng/api/v1/live/${CHANNEL}/replays`;
/** Their media server refuses requests that don't say who they are. */
export const USER_AGENT = "SpiritLifeSOM-ReplayCopy/1.0";

const MAX_AGE_SECONDS = 300;

/** Checks `t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`. */
export async function verifySignature(
  header: string | null, body: string, secret: string, nowMs = Date.now(),
): Promise<boolean> {
  const parts = new Map((header ?? "").split(",").map((p) => {
    const i = p.indexOf("=");
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as [string, string];
  }));
  const t = parts.get("t") ?? "";
  const v1 = parts.get("v1") ?? "";
  if (!secret || !/^\d+$/.test(t) || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  if (Math.abs(nowMs / 1000 - Number(t)) > MAX_AGE_SECONDS) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const given = Uint8Array.from(v1.match(/../g)!, (h) => parseInt(h, 16));
  // verify() compares in constant time.
  return crypto.subtle.verify("HMAC", key, given, enc.encode(`${t}.${body}`));
}

/** "Test", "TESTING", "test 2": nobody is told and nothing is copied. */
export const isTestTitle = (title: unknown): boolean =>
  /^\s*test(ing)?(\s*\d+)?\s*$/i.test(String(title ?? ""));

/** Only ever copy from Seraphmedia's own media server. */
export const isMediaUrl = (url: unknown): url is string => {
  try {
    const u = new URL(String(url));
    return u.protocol === "https:" && u.hostname === "media.seraphmedia.com.ng" && !u.port;
  } catch {
    return false;
  }
};

export const isBroadcastId = (id: unknown): id is string =>
  typeof id === "string" && /^[A-Za-z0-9-]{8,64}$/.test(id);

export const replayKey = (broadcastId: string) => `live-replays/${broadcastId}.mp3`;
