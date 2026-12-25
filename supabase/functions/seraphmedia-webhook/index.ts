import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { CHANNEL, isBroadcastId, isMediaUrl, isTestTitle, verifySignature } from "../_shared/seraphmedia.ts";

/**
 * Receives Seraphmedia's live-channel webhooks.
 *
 * live.started  -> bell, then the WhatsApp group
 * live.ended    -> remembers when
 * replay.ready  -> bell, then live-replays-sync copies the audio to R2
 *
 * Anyone can reach this URL, so nothing is believed until the signature
 * matches SERAPHMEDIA_WEBHOOK_SECRET. A repeat is harmless: the database
 * claims each notice once. Seraphmedia waits 10 seconds and never retries, so
 * slow work happens after the answer, and live-replays-sync catches misses.
 */

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const MAX_BODY = 64 * 1024;

/** Calls one of our own functions; a failure is logged, never thrown. */
async function call(name: string, body: unknown) {
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const detail = await res.text();
    if (!res.ok) console.error(`${name} answered ${res.status}: ${detail}`);
  } catch (error) {
    console.error(`${name} could not be reached:`, error);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const secret = Deno.env.get("SERAPHMEDIA_WEBHOOK_SECRET");
  if (!secret) return json({ error: "SERAPHMEDIA_WEBHOOK_SECRET is not set" }, 500);

  const raw = await req.text();
  if (raw.length > MAX_BODY) return json({ error: "Too large" }, 413);
  if (!(await verifySignature(req.headers.get("X-Seraphmedia-Signature"), raw, secret))) {
    return json({ error: "Bad signature" }, 401);
  }

  let msg: { event?: string; channel?: { slug?: string }; data?: Record<string, unknown> };
  try {
    msg = JSON.parse(raw);
  } catch {
    return json({ error: "Not JSON" }, 400);
  }

  if (msg.event === "ping") return json({ ok: true });
  if (msg.channel?.slug !== CHANNEL) return json({ ok: true, ignored: "another channel" });
  if (!["live.started", "live.ended", "replay.ready"].includes(msg.event ?? "")) {
    return json({ ok: true, ignored: "unknown event" });
  }

  const data = msg.data ?? {};
  if (!isBroadcastId(data.broadcast_id)) return json({ error: "No broadcast_id" }, 400);
  const id = data.broadcast_id;
  const row: Record<string, unknown> = { broadcast_id: id };
  for (const field of ["title", "started_at", "ended_at", "duration"]) {
    if (data[field]) row[field] = data[field];
  }
  if (isMediaUrl(data.audio_url)) row.source_audio_url = data.audio_url;

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (isTestTitle(data.title)) {
    // Remembered as hidden: its replay arrives under a title that no longer says "Test".
    // A broadcast already saved is left alone, so renaming a real one cannot hide it.
    const { error } = await admin.from("live_broadcasts").upsert(
      { broadcast_id: id, title: data.title, started_at: data.started_at ?? null, hidden_at: new Date().toISOString() },
      { onConflict: "broadcast_id", ignoreDuplicates: true },
    );
    if (error) console.error("could not save the test broadcast:", error.message);
    return json({ ok: !error, ignored: "test broadcast" }, error ? 500 : 200);
  }

  if (msg.event === "replay.ready") {
    // A replay's title is made up from the channel and date. Keep the stream's own name.
    const { data: known } = await admin.from("live_broadcasts").select("title").eq("broadcast_id", id).maybeSingle();
    if (known?.title) delete row.title;
  }

  const { error } = await admin.from("live_broadcasts").upsert(row, { onConflict: "broadcast_id" });
  if (error) {
    console.error("could not save the broadcast:", error.message);
    return json({ error: "Could not save" }, 500);
  }
  if (msg.event === "live.ended") return json({ ok: true });

  const kind = msg.event === "live.started" ? "live" : "replay";
  const { data: told, error: noticeError } = await admin.rpc("live_broadcast_notify", {
    p_broadcast_id: id,
    p_kind: kind,
  });
  if (noticeError) console.error(`${kind} notice failed:`, noticeError.message);

  if (kind === "live" && told) {
    EdgeRuntime.waitUntil(call("whatsapp-group-post", { kind: "live_started", broadcast_id: id }));
  }
  if (kind === "replay") EdgeRuntime.waitUntil(call("live-replays-sync", {}));

  return json({ ok: true, notified: Boolean(told) }, noticeError ? 500 : 200);
});
