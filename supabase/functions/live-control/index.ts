import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { CHANNEL, isBroadcastId, USER_AGENT } from "../_shared/seraphmedia.ts";
import { type Action, controlRefusal, isStudioUrl, MAX_TITLE } from "../_shared/live-control.ts";

/**
 * Starts or ends the school's broadcast, or deletes a replay, on Seraphmedia.
 *
 *   { action: "start", title }              -> { studio_url, title }
 *   { action: "end" }                       -> { ok: true }
 *   { action: "delete_replay", broadcast_id } -> { ok: true }
 *
 * Admins only, not teachers: whoever gets the studio link can speak on the
 * channel. SERAPHMEDIA_CONTROL_KEY stays here, and the link is never logged.
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: "Sign in first." }, 401);
  const { data: profile } = await admin.from("profiles").select("role, email").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return json({ error: "Only admins can control the live channel." }, 403);

  const key = Deno.env.get("SERAPHMEDIA_CONTROL_KEY");
  if (!key) return json({ error: "Going live from here is not set up yet: SERAPHMEDIA_CONTROL_KEY is missing." }, 503);

  const body = await req.json().catch(() => ({}));
  const action = body?.action as Action;
  let method = "POST";
  let path: string;
  let payload: string | undefined;
  let summary: string;
  let id: string | null = null;

  if (action === "start") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title || title.length > MAX_TITLE) return json({ error: `Give the broadcast a name of up to ${MAX_TITLE} characters.` }, 422);
    path = "/start";
    payload = JSON.stringify({ title });
    summary = `Opened the live studio: ${title}`;
  } else if (action === "end") {
    path = "/end";
    summary = "Stopped the live broadcast";
  } else if (action === "delete_replay") {
    if (!isBroadcastId(body.broadcast_id)) return json({ error: "Unknown replay" }, 400);
    id = body.broadcast_id as string;
    method = "DELETE";
    path = `/replays/${id}`;
    summary = "Deleted a live replay from Seraphmedia";
  } else {
    return json({ error: "Unknown action" }, 400);
  }

  let res: Response;
  try {
    res = await fetch(`https://www.seraphmedia.com.ng/api/v1/live/${CHANNEL}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "User-Agent": USER_AGENT },
      body: payload,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error(`Seraphmedia ${action} could not be reached:`, error);
    return json({ error: controlRefusal(action, 0).error }, 502);
  }

  const answer = await res.json().catch(() => null);
  // A replay Seraphmedia no longer has is what was asked for.
  const gone = action === "delete_replay" && res.status === 404;
  if (!res.ok && !gone) {
    console.error(`Seraphmedia ${action} answered ${res.status}:`, answer?.error, answer?.reason);
    const no = controlRefusal(action, res.status, answer?.reason);
    return json({ error: no.error }, no.status);
  }

  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: user.id,
    actor_email: profile.email ?? user.email ?? null,
    actor_role: profile.role,
    action: `live.${action}`,
    entity_type: "live_broadcast",
    entity_id: null,
    summary,
    metadata: { broadcast_id: id ?? answer?.data?.broadcast_id ?? null },
  });
  if (auditError) console.error("live-control: audit write failed:", auditError.message);

  if (action !== "start") return json({ ok: true });
  if (!isStudioUrl(answer?.data?.studio_url)) {
    console.error("Seraphmedia start gave no usable studio link");
    return json({ error: controlRefusal(action, 0).error }, 502);
  }
  return json({ studio_url: answer.data.studio_url, title: answer.data.title ?? null });
});
