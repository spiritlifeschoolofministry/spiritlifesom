import { supabase } from "@/integrations/supabase/client";
import { r2Storage } from "@/lib/r2-storage";
import { fetchReplays, type LiveReplay } from "@/lib/seraphmedia";

type Known = Pick<LiveReplay, "id" | "started_at">;
type Named = Known & { title: string };

/**
 * The school's own copies first, then any replay not copied yet; newest first.
 * `hidden` are tests and deleted replays, which Seraphmedia still lists.
 * `named` are our names for replays, used over Seraphmedia's.
 */
export const mergeReplays = (saved: LiveReplay[], remote: LiveReplay[], hidden: Known[] = [], named: Named[] = []): LiveReplay[] => {
  const time = (r: Known) => (r.started_at ? Date.parse(r.started_at) : 0);
  const ids = new Set([...saved, ...hidden].map((r) => r.id));
  const times = new Set([...saved, ...hidden].map(time).filter(Boolean));
  const name = (r: LiveReplay) => named.find((n) => n.id === r.id || (time(n) > 0 && time(n) === time(r)))?.title ?? r.title;
  const waiting = remote.filter((r) => !ids.has(r.id) && !times.has(time(r))).map((r) => ({ ...r, title: name(r) }));
  return [...saved, ...waiting].sort((a, b) => time(b) - time(a));
};

const fetchSaved = async (): Promise<{ saved: LiveReplay[]; hidden: Known[]; named: Named[] }> => {
  const { data, error } = await supabase
    .from("live_broadcasts")
    .select("broadcast_id, title, started_at, duration, storage_path, hidden_at, custom_title")
    .order("started_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const rows = data ?? [];
  const hidden = rows.filter((r) => r.hidden_at).map((r) => ({ id: r.broadcast_id, started_at: r.started_at }));
  const shown = rows.filter((r) => !r.hidden_at);
  const named = shown.flatMap((r) => {
    const title = r.custom_title || r.title;
    return title ? [{ id: r.broadcast_id, started_at: r.started_at, title }] : [];
  });
  const saved = shown.filter((r) => r.storage_path).map((r) => ({
    id: r.broadcast_id,
    title: r.custom_title || r.title || "Live broadcast",
    started_at: r.started_at,
    duration: r.duration,
    audio_url: r2Storage.getPublicUrl(r.storage_path as string),
  }));
  return { saved, hidden, named };
};

/** Either source alone is worth showing; it fails only when both do. */
export const fetchAllReplays = async (signal?: AbortSignal): Promise<LiveReplay[]> => {
  const [saved, remote] = await Promise.allSettled([fetchSaved(), fetchReplays(signal)]);
  if (saved.status === "rejected" && remote.status === "rejected") throw saved.reason;
  return mergeReplays(
    saved.status === "fulfilled" ? saved.value.saved : [],
    remote.status === "fulfilled" ? remote.value : [],
    saved.status === "fulfilled" ? saved.value.hidden : [],
    saved.status === "fulfilled" ? saved.value.named : [],
  );
};

/** Admins only. Hides it everywhere at once; the R2 file follows within moments. */
export const deleteReplay = async (replay: LiveReplay): Promise<void> => {
  const { error } = await supabase.rpc("live_replay_delete", {
    p_broadcast_id: replay.id,
    p_title: replay.title,
    p_started_at: replay.started_at ?? undefined,
  });
  if (error) throw error;
};

/** Admins only. An empty name goes back to the broadcast's own title. */
export const renameReplay = async (replay: LiveReplay, name: string): Promise<void> => {
  const { error } = await supabase.rpc("live_replay_rename", {
    p_broadcast_id: replay.id,
    p_name: name,
    p_started_at: replay.started_at ?? undefined,
  });
  if (error) throw error;
};
