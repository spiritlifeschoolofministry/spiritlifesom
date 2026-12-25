import { supabase } from "@/integrations/supabase/client";
import { r2Storage } from "@/lib/r2-storage";
import { fetchReplays, type LiveReplay } from "@/lib/seraphmedia";

/** The school's own copies first, then any replay not copied yet; newest first. */
export const mergeReplays = (saved: LiveReplay[], remote: LiveReplay[]): LiveReplay[] => {
  const time = (r: LiveReplay) => (r.started_at ? Date.parse(r.started_at) : 0);
  const ids = new Set(saved.map((r) => r.id));
  const times = new Set(saved.map(time).filter(Boolean));
  return [...saved, ...remote.filter((r) => !ids.has(r.id) && !times.has(time(r)))].sort((a, b) => time(b) - time(a));
};

const fetchSaved = async (): Promise<LiveReplay[]> => {
  const { data, error } = await supabase
    .from("live_broadcasts")
    .select("broadcast_id, title, started_at, duration, storage_path")
    .not("storage_path", "is", null)
    .order("started_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.broadcast_id,
    title: r.title ?? "Live broadcast",
    started_at: r.started_at,
    duration: r.duration,
    audio_url: r2Storage.getPublicUrl(r.storage_path as string),
  }));
};

/** Either source alone is worth showing; it fails only when both do. */
export const fetchAllReplays = async (signal?: AbortSignal): Promise<LiveReplay[]> => {
  const [saved, remote] = await Promise.allSettled([fetchSaved(), fetchReplays(signal)]);
  if (saved.status === "rejected" && remote.status === "rejected") throw saved.reason;
  return mergeReplays(
    saved.status === "fulfilled" ? saved.value : [],
    remote.status === "fulfilled" ? remote.value : [],
  );
};
