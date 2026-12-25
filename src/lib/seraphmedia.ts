/**
 * Sermons from Seraphmedia's free public API (no key, CORS open).
 * Docs: https://www.seraphmedia.com.ng/developers
 *
 * The API matches `q` as one phrase and has no artist filter, so this loads
 * every message whose title or artist contains "Obadare" (about nine requests)
 * and filters by preacher and search words here. Callers should cache the
 * result: uncached requests are limited to about 60 a minute per visitor.
 */
export const SERAPHMEDIA_URL = "https://www.seraphmedia.com.ng";

const PAGE_SIZE = 50;
/** A stop for a bad `total`, far above the real count (405 in Dec 2026). */
const MAX_PAGES = 30;

export const PREACHERS = [
  { id: "cherub", name: "Prophet Cherub Obadare" },
  { id: "folakemi", name: "Pastor Folakemi Obadare" },
] as const;

export type PreacherId = (typeof PREACHERS)[number]["id"];

export interface SeraphTrack {
  slug: string;
  title: string;
  artist: string | null;
  duration: string | null;
  image_url: string | null;
  published_at: string | null;
}

export interface Sermon extends SeraphTrack {
  preacher: PreacherId;
}

const plain = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Spellings vary ("PROPHET CHERUB OBADARE", "... Obadare Felix"), so match the start. */
export const preacherOf = (artist: string | null): PreacherId | null => {
  const name = plain(artist ?? "");
  return PREACHERS.find((p) => name.startsWith(plain(p.name)))?.id ?? null;
};

/** Keep the two preachers' messages, once each, in the API's newest-first order. */
export const toSermons = (tracks: SeraphTrack[]): Sermon[] => {
  const seen = new Set<string>();
  return tracks.flatMap((track) => {
    const preacher = preacherOf(track.artist);
    if (!preacher || !track.slug || seen.has(track.slug)) return [];
    seen.add(track.slug);
    return [{ ...track, preacher }];
  });
};

/** Every search word must appear in the title or the preacher's name. */
export const filterSermons = (sermons: Sermon[], search: string, preacher: PreacherId | "all") => {
  const words = plain(search).split(" ").filter(Boolean);
  return sermons.filter((s) => {
    if (preacher !== "all" && s.preacher !== preacher) return false;
    const text = plain(`${s.title} ${s.artist ?? ""}`);
    return words.every((word) => text.includes(word));
  });
};

export const sermonPageUrl = (slug: string) => `${SERAPHMEDIA_URL}/audio/${encodeURIComponent(slug)}`;

export const sermonEmbedUrl = (slug: string, dark: boolean) =>
  `${SERAPHMEDIA_URL}/embed/audio/${encodeURIComponent(slug)}${dark ? "" : "?theme=light"}`;

const fetchPage = async (page: number, signal?: AbortSignal) => {
  const params = new URLSearchParams({ type: "message", q: "obadare", limit: String(PAGE_SIZE), page: String(page) });
  const res = await fetch(`${SERAPHMEDIA_URL}/api/v1/tracks?${params}`, { signal });
  if (!res.ok) throw new Error(`Seraphmedia answered ${res.status}`);
  return (await res.json()) as { data: SeraphTrack[]; total: number };
};

export const fetchSermons = async (signal?: AbortSignal): Promise<Sermon[]> => {
  const first = await fetchPage(1, signal);
  const pages = Math.min(Math.ceil(first.total / PAGE_SIZE), MAX_PAGES);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(i + 2, signal)),
  );
  return toSermons([first, ...rest].flatMap((p) => p.data));
};

/** The school's own live channel. */
export const LIVE_CHANNEL = "p-30c873a5e5";
export const LIVE_PAGE_URL = `${SERAPHMEDIA_URL}/u/spiritlifesom/live`;

export const liveEmbedUrl = (dark: boolean) =>
  `${SERAPHMEDIA_URL}/embed/live/${LIVE_CHANNEL}${dark ? "" : "?theme=light"}`;

/** Never announced or copied. The same rule as in supabase/functions/_shared/seraphmedia.ts. */
export const isTestTitle = (title: string): boolean => /^\s*test(ing)?(\s*\d+)?\s*$/i.test(title);

export interface LiveStatus {
  on_air: boolean;
  /** When this broadcast began, in ms; null when off air. */
  since: number | null;
}

/** How often the on-air status is refreshed. */
export const LIVE_STATUS_MS = 20_000;

/**
 * Whether the school is on air. Seraphmedia lets this answer be reused for
 * minutes, so `t` changes every 20 seconds, the same for every viewer: fresh
 * enough, while they all still share one cached copy.
 */
export const fetchLiveStatus = async (signal?: AbortSignal): Promise<LiveStatus> => {
  const t = Math.floor(Date.now() / LIVE_STATUS_MS);
  const res = await fetch(`${SERAPHMEDIA_URL}/api/v1/live/${LIVE_CHANNEL}?t=${t}`, { signal });
  if (!res.ok) throw new Error(`Seraphmedia answered ${res.status}`);
  const { data } = (await res.json()) as { data: { on_air: boolean; live_since: string | null } };
  // "+0000" is not a form every browser reads; "+00:00" is.
  const since = Date.parse((data.live_since ?? "").replace(/([+-]\d\d)(\d\d)$/, "$1:$2"));
  return { on_air: data.on_air, since: data.on_air && !Number.isNaN(since) ? since : null };
};

export interface LiveReplay {
  id: string;
  title: string;
  started_at: string | null;
  duration: string | null;
  audio_url: string | null;
}

/** Newest first. Seraphmedia deletes each replay 3 days after the broadcast. */
export const fetchReplays = async (signal?: AbortSignal): Promise<LiveReplay[]> => {
  const res = await fetch(`${SERAPHMEDIA_URL}/api/v1/live/${LIVE_CHANNEL}/replays`, { signal });
  if (!res.ok) throw new Error(`Seraphmedia answered ${res.status}`);
  return ((await res.json()) as { data: LiveReplay[] }).data.filter((r) => r.audio_url);
};

export interface ChatMessage {
  id: string;
  author: string;
  is_host: boolean;
  at: string;
  body: string;
}

export interface LiveChatFeed {
  pinned: string | null;
  messages: ChatMessage[];
}

/** The last 50 messages, oldest first. Seraphmedia refreshes it every 5 seconds. */
export const fetchChat = async (signal?: AbortSignal): Promise<LiveChatFeed> => {
  const res = await fetch(`${SERAPHMEDIA_URL}/api/v1/live/${LIVE_CHANNEL}/chat`, { signal });
  if (!res.ok) throw new Error(`Seraphmedia answered ${res.status}`);
  const { pinned, data } = (await res.json()) as { pinned: string | null; data: ChatMessage[] };
  const messages = data.map((m) => ({ ...m, id: String(m.id) }));
  return { pinned, messages: messages.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)) };
};
