import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { isBroadcastId, isMediaUrl, isTestTitle, REPLAYS_API, replayKey, USER_AGENT } from "../_shared/seraphmedia.ts";
import { copyReplay, type CopyState } from "../_shared/replay-copy.ts";

/**
 * Keeps the school's replays: finds any the webhook missed, and copies each to
 * R2 before Seraphmedia deletes it at 14 days. Removes the copy of any that has
 * been hidden: a test, or one an admin deleted.
 *
 * Called by pg_cron every 30 minutes and by seraphmedia-webhook when a replay
 * is ready. The caller is not authenticated and chooses nothing: what is
 * copied comes from the school's own channel. A row is locked while it is
 * copied, so overlapping calls do not repeat work.
 */

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

/** Stop starting new parts after this; the platform ends a run at 150 seconds. */
const BUDGET_MS = 90_000;
/** Longer than any run can last, so a lock only outlives a run that died. */
const LOCK_MS = 5 * 60_000;
const MAX_ATTEMPTS = 20;

interface Replay {
  id: string;
  title: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration: string | null;
  audio_url: string | null;
}

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

const source = (url: string, init: RequestInit = {}) =>
  fetch(url, {
    ...init,
    headers: { ...(init.headers as Record<string, string>), "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(45_000),
  });

async function findReplays(admin: Admin) {
  const res = await source(REPLAYS_API);
  if (!res.ok) throw new Error(`Seraphmedia answered ${res.status}`);
  const { data } = (await res.json()) as { data: Replay[] };

  for (const r of data ?? []) {
    if (!isBroadcastId(r.id) || !isMediaUrl(r.audio_url) || isTestTitle(r.title)) continue;

    // The webhook may already have this one. Match on the start time too, in
    // case the feed's id is not the webhook's broadcast_id.
    let query = admin.from("live_broadcasts").select("broadcast_id, title, source_audio_url, hidden_at");
    // Sent as written: a JS Date would drop the microseconds and never match.
    query = /^[\d:.TZ+-]+$/.test(r.started_at ?? "")
      ? query.or(`broadcast_id.eq.${r.id},started_at.eq."${r.started_at}"`)
      : query.eq("broadcast_id", r.id);
    const { data: known, error } = await query.limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    if (known?.source_audio_url || known?.hidden_at) continue;

    const id = known?.broadcast_id ?? r.id;
    const { error: saveError } = await admin.from("live_broadcasts").upsert({
      broadcast_id: id,
      // The stream's own name, when we have it, not the one made up for the replay.
      title: known?.title || r.title,
      started_at: r.started_at,
      ended_at: r.ended_at,
      duration: r.duration,
      source_audio_url: r.audio_url,
    }, { onConflict: "broadcast_id" });
    if (saveError) throw new Error(saveError.message);

    const { error: noticeError } = await admin.rpc("live_broadcast_notify", { p_broadcast_id: id, p_kind: "replay" });
    if (noticeError) console.error("replay notice failed:", noticeError.message);
  }
}

function r2() {
  const env = (name: string) => {
    const value = Deno.env.get(name);
    if (!value) throw new Error(`R2 is not configured: missing ${name}`);
    return value;
  };
  const client = new AwsClient({
    accessKeyId: env("R2_ACCESS_KEY_ID"),
    secretAccessKey: env("R2_SECRET_ACCESS_KEY"),
    service: "s3",
    region: "auto",
  });
  const bucketUrl = `https://${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com/${env("R2_BUCKET_NAME")}`;
  return { client, bucketUrl };
}

async function removeHidden(admin: Admin) {
  const { data: hidden, error } = await admin
    .from("live_broadcasts")
    .select("broadcast_id, storage_path")
    .not("hidden_at", "is", null)
    .not("storage_path", "is", null);
  if (error) throw new Error(error.message);
  if (!hidden?.length) return;

  const { client, bucketUrl } = r2();
  for (const { broadcast_id: id, storage_path: path } of hidden) {
    // Only ever this broadcast's own file, whatever the row says.
    if (path !== replayKey(id)) {
      console.error(`not deleting the file of ${id}: unexpected path`);
      continue;
    }
    const res = await client.fetch(`${bucketUrl}/${path}`, { method: "DELETE" });
    await res.body?.cancel();
    if (!res.ok && res.status !== 404) {
      // The path is kept, so the next run tries again.
      console.error(`deleting replay ${id} answered ${res.status}`);
      continue;
    }
    const { error: e } = await admin.from("live_broadcasts")
      .update({ storage_path: null, size_bytes: null }).eq("broadcast_id", id);
    if (e) throw new Error(e.message);
  }
}

async function copyReplays(admin: Admin, deadline: number) {
  const { client, bucketUrl } = r2();

  const { data: waiting, error } = await admin
    .from("live_broadcasts")
    .select("broadcast_id")
    .is("storage_path", null)
    .is("hidden_at", null)
    .not("source_audio_url", "is", null)
    .lt("copy_attempts", MAX_ATTEMPTS)
    // Oldest first: it is the next to be deleted.
    .order("started_at", { ascending: true });
  if (error) throw new Error(error.message);

  for (const { broadcast_id: id } of waiting ?? []) {
    if (Date.now() > deadline) return;

    const now = new Date();
    const { data: row, error: lockError } = await admin
      .from("live_broadcasts")
      .update({ copy_locked_until: new Date(now.getTime() + LOCK_MS).toISOString() })
      .eq("broadcast_id", id)
      .is("storage_path", null)
      .is("hidden_at", null)
      .or(`copy_locked_until.is.null,copy_locked_until.lt."${now.toISOString()}"`)
      .select("source_audio_url, copy_state, copy_attempts")
      .maybeSingle();
    if (lockError) throw new Error(lockError.message);
    if (!row) continue;

    const update = async (values: Record<string, unknown>) => {
      const { error: e } = await admin.from("live_broadcasts").update(values).eq("broadcast_id", id);
      if (e) throw new Error(e.message);
    };

    try {
      const key = replayKey(id);
      const size = await copyReplay({
        sourceUrl: row.source_audio_url,
        targetUrl: `${bucketUrl}/${key}`,
        state: row.copy_state as CopyState | null,
        source,
        r2: (url, init) => client.fetch(url, init),
        save: (state) => update({ copy_state: state }),
        outOfTime: () => Date.now() > deadline,
      });
      await update(size === null
        ? { copy_locked_until: null }
        : { storage_path: key, size_bytes: size, copy_state: null, copy_error: null, copy_locked_until: null });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      console.error(`copying replay ${id} failed:`, message);
      await update({ copy_error: message.slice(0, 500), copy_attempts: row.copy_attempts + 1, copy_locked_until: null });
    }
  }
}

Deno.serve((req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });

  const deadline = Date.now() + BUDGET_MS;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Answer at once: cron and the webhook do not wait for a copy.
  EdgeRuntime.waitUntil((async () => {
    await removeHidden(admin).catch((e) => console.error("removing hidden replays failed:", e));
    // Separate, so Seraphmedia's API being down does not stop a copy.
    await findReplays(admin).catch((e) => console.error("finding replays failed:", e));
    await copyReplays(admin, deadline).catch((e) => console.error("copying replays failed:", e));
  })());

  return new Response(JSON.stringify({ started: true }), {
    status: 202,
    headers: { "Content-Type": "application/json" },
  });
});
