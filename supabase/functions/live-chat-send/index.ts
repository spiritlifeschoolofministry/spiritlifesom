import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { CHANNEL, USER_AGENT } from "../_shared/seraphmedia.ts";
import { authorRef, cleanText, MAX_TEXT, publicName, refusal } from "../_shared/live-chat.ts";

/**
 * Posts a signed-in student's message to the school's live chat on Seraphmedia.
 *
 * SERAPHMEDIA_CHAT_KEY can post as anybody, so it stays here. The name comes
 * from the caller's own profile, never from the request.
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

  const key = Deno.env.get("SERAPHMEDIA_CHAT_KEY");
  if (!key) return json({ error: "The chat is not set up yet." }, 503);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ error: "Sign in to chat." }, 401);

  const body = await req.json().catch(() => ({}));
  const clientId = String(body?.client_id ?? "");
  if (!/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(clientId)) return json({ error: "client_id is required" }, 400);
  const text = cleanText(body?.text);
  if (!text) return json({ error: `Write a message of up to ${MAX_TEXT} characters.` }, 422);

  const [{ data: profile }, { data: student }] = await Promise.all([
    admin.from("profiles").select("role, first_name, last_name").eq("id", user.id).maybeSingle(),
    admin.from("students").select("admission_status").eq("profile_id", user.id).maybeSingle(),
  ]);
  const staff = profile?.role === "admin" || profile?.role === "teacher";
  const admitted = ["ADMITTED", "GRADUATE"].includes(String(student?.admission_status ?? "").toUpperCase());
  if (!staff && !admitted) return json({ error: "You can join the chat once you are admitted." }, 403);

  const { data: claim, error: claimError } = await admin.rpc("live_chat_claim", { p_user_id: user.id, p_client_id: clientId });
  if (claimError) {
    console.error("chat claim failed:", claimError.message);
    return json({ error: "The chat is not available right now. Try again shortly." }, 500);
  }
  if (claim === "slow") return json({ error: "You're sending too fast. Wait a few seconds." }, 429);
  if (claim !== "ok") return json({ error: "client_id is already used" }, 400);

  let res: Response;
  try {
    res = await fetch(`https://www.seraphmedia.com.ng/api/v1/live/${CHANNEL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "User-Agent": USER_AGENT },
      body: JSON.stringify({
        client_id: clientId,
        author: publicName(profile?.first_name ?? null, profile?.last_name ?? null),
        author_ref: await authorRef(user.id),
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("Seraphmedia chat could not be reached:", error);
    return json({ error: refusal(0).error }, 502);
  }

  const answer = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`Seraphmedia chat answered ${res.status}:`, answer?.error);
    const no = refusal(res.status);
    return json({ error: no.error }, no.status);
  }

  const id = answer?.data?.id == null ? null : String(answer.data.id);
  if (id) {
    const { error } = await admin.from("live_chat_sends").update({ message_id: id }).eq("client_id", clientId);
    if (error) console.error("could not record the message id:", error.message);
  }
  return json({ id, author: answer?.data?.author ?? null });
});
