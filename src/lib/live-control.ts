import { supabase } from "@/integrations/supabase/client";
import { edgeErrorMessage } from "@/lib/edge-error";

const FALLBACK = "That didn't work. Check your connection and try again.";

const call = async <T>(body: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabase.functions.invoke("live-control", { body });
  if (error || data?.error) {
    const answered = !error || (error as { context?: unknown }).context instanceof Response;
    throw new Error(answered ? await edgeErrorMessage(error, data, FALLBACK) : FALLBACK);
  }
  return data as T;
};

/** A one-use link to the studio, good for 15 minutes. Each one counts towards the channel's daily limit. */
export const startBroadcast = (title: string) => call<{ studio_url: string }>({ action: "start", title });
export const endBroadcast = () => call<{ ok: true }>({ action: "end" });
export const deleteSeraphmediaReplay = (id: string) => call<{ ok: true }>({ action: "delete_replay", broadcast_id: id });
