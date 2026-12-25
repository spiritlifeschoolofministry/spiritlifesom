/** Rules for controlling the live channel, tested in `src/test/live-control.test.tsx`. */

export const MAX_TITLE = 120;

export type Action = "start" | "end" | "delete_replay";

const BLOCKED: Record<string, string> = {
  on_air: "You are already on air. Stop that broadcast first.",
  daily_limit: "Today's broadcast hours on Seraphmedia are used up.",
  paused: "The channel just reached its time limit. Wait a while and try again.",
};

/** What to tell the admin when Seraphmedia says no. */
export const controlRefusal = (action: Action, status: number, reason?: unknown): { status: number; error: string } => {
  switch (status) {
    case 401: return { status: 502, error: "Seraphmedia did not accept the control key. Make a new one there and save it again." };
    case 403: return { status: 502, error: "The control key is not allowed to do this. Tick it in Seraphmedia, Live studio › Your website, and save the new key." };
    case 409: return {
      status: 409,
      error: action === "end" ? "You are already off air." : BLOCKED[String(reason)] ?? "The channel can't go live right now.",
    };
    case 422: return { status: 422, error: `Use a name of up to ${MAX_TITLE} characters.` };
    case 429: return { status: 429, error: "Too many requests. Wait a minute and try again." };
    default: return { status: 502, error: "Seraphmedia is not answering right now. Try again shortly." };
  }
};

/** The studio link opens a microphone in our page, so it must be Seraphmedia's own. */
export const isStudioUrl = (url: unknown): url is string => {
  try {
    const u = new URL(String(url));
    return u.origin === "https://www.seraphmedia.com.ng" && u.pathname.startsWith("/embed/studio/");
  } catch {
    return false;
  }
};
