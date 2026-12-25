/** Rules for the live chat, tested in `src/test/live-chat.test.tsx`. */

export const MAX_TEXT = 500;

/**
 * "Ada L.": Seraphmedia's chat is public, so a full name never leaves the
 * portal. A name with nothing usable in it becomes "Student".
 */
export const publicName = (first: string | null, last: string | null): string => {
  const clean = (value: string | null) => (value ?? "").replace(/[^\p{L}\p{M}' -]/gu, "").trim();
  const given = [...(clean(first).split(/\s+/)[0] ?? "")].slice(0, 30).join("");
  const initial = clean(last).match(/\p{L}/u)?.[0];
  if (!given) return "Student";
  return initial ? `${given} ${initial.toUpperCase()}.` : given;
};

/** The message as it will be sent, or null if there is nothing to send. */
export const cleanText = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  // Control and direction characters can disguise what a message says.
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u0009\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return text && text.length <= MAX_TEXT ? text : null;
};

/** Always the same for one person, and says nothing about who they are. */
export const authorRef = async (userId: string): Promise<string> => {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`slsm-live-chat:${userId}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
};

/** What to tell the sender when Seraphmedia says no. */
export const refusal = (status: number): { status: number; error: string } => {
  switch (status) {
    case 403: return { status: 403, error: "The host has muted you in this chat." };
    case 409: return { status: 409, error: "The chat opens when we go live." };
    case 422: return { status: 422, error: "That message could not be sent. Try rewording it." };
    case 429: return { status: 429, error: "The chat is busy. Wait a moment and try again." };
    default: return { status: 502, error: "The chat is not available right now. Try again shortly." };
  }
};
