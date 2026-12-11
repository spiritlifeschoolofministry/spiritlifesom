/**
 * Device checks run before (and, where cheap, during) an exam: connection
 * speed, browser, extra monitors and known AI/helper extensions.
 *
 * Every check here is best-effort. Browsers expose very little of this, so a
 * check that cannot run reports "unknown" rather than guessing.
 */

export type ConnectionResult = {
  /** Measured download speed in Mbps, or null if the test could not run. */
  downMbps: number | null;
  /** Round-trip time of a tiny request, in ms. */
  latencyMs: number | null;
  /** The browser's own estimate (Chrome/Edge only), in Mbps. */
  estimatedMbps: number | null;
};

/** Below this, snapshots and audio clips start falling behind. */
export const MIN_DOWN_MBPS = 1;

/**
 * Times a download of the app's own largest script, bypassing the cache.
 * It is already on our server, so the test adds no dependency and no data
 * leaves the site. Upload is not measured: a static host has nothing to
 * receive it, and the exam itself flags snapshots that stop arriving.
 */
export async function measureConnection(): Promise<ConnectionResult> {
  const conn = (navigator as Navigator & { connection?: { downlink?: number } }).connection;
  const estimatedMbps = typeof conn?.downlink === "number" ? conn.downlink : null;

  let latencyMs: number | null = null;
  try {
    const t0 = performance.now();
    await fetch(`${location.origin}/?ping=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    latencyMs = Math.round(performance.now() - t0);
  } catch { /* offline or blocked */ }

  let downMbps: number | null = null;
  const scripts = Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]"))
    .map((s) => s.src)
    .filter((src) => src.startsWith(location.origin));
  const target = scripts[0];
  if (target) {
    try {
      const t0 = performance.now();
      const res = await fetch(`${target}${target.includes("?") ? "&" : "?"}speed=${Date.now()}`, { cache: "no-store" });
      const bytes = (await res.arrayBuffer()).byteLength;
      const seconds = (performance.now() - t0) / 1000;
      // A tiny file finishes inside the connection setup and says nothing.
      if (bytes > 50_000 && seconds > 0) downMbps = Math.round(((bytes * 8) / seconds / 1e6) * 100) / 100;
    } catch { /* leave null */ }
  }

  return { downMbps, latencyMs, estimatedMbps };
}

export type BrowserInfo = { name: string; version: number | null; supported: boolean; outdated: boolean };

/** Oldest versions the exam is tested on. */
const MIN_VERSION: Record<string, number> = { Chrome: 110, Edge: 110, Firefox: 115, Safari: 16 };

export function detectBrowser(ua: string = navigator.userAgent): BrowserInfo {
  const match = (re: RegExp) => { const m = ua.match(re); return m ? parseInt(m[1], 10) : null; };
  let name = "Unknown";
  let version: number | null = null;
  if (/Edg\//.test(ua)) { name = "Edge"; version = match(/Edg\/(\d+)/); }
  else if (/OPR\/|Opera/.test(ua)) { name = "Opera"; version = match(/OPR\/(\d+)/); }
  else if (/SamsungBrowser/.test(ua)) { name = "Samsung Internet"; version = match(/SamsungBrowser\/(\d+)/); }
  else if (/Firefox\//.test(ua)) { name = "Firefox"; version = match(/Firefox\/(\d+)/); }
  else if (/CriOS\//.test(ua)) { name = "Chrome"; version = match(/CriOS\/(\d+)/); }
  else if (/Chrome\//.test(ua)) { name = "Chrome"; version = match(/Chrome\/(\d+)/); }
  else if (/Safari\//.test(ua)) { name = "Safari"; version = match(/Version\/(\d+)/); }
  const supported = name in MIN_VERSION;
  const outdated = supported && version !== null && version < MIN_VERSION[name];
  return { name, version, supported, outdated };
}

/**
 * true: a second monitor is connected. null: this browser cannot tell
 * (only Chrome and Edge expose `screen.isExtended`).
 */
export function hasExtraScreen(): boolean | null {
  const s = window.screen as Screen & { isExtended?: boolean };
  return typeof s.isExtended === "boolean" ? s.isExtended : null;
}

/** Calls back when monitors are plugged in or out. Returns an unsubscribe. */
export function onScreenChange(cb: () => void): () => void {
  const s = window.screen as Screen & EventTarget;
  if (typeof s.addEventListener !== "function") return () => {};
  s.addEventListener("change", cb);
  return () => s.removeEventListener("change", cb);
}

/**
 * Traces that known AI and writing-helper extensions leave in the page.
 *
 * A web page cannot list installed extensions; it can only notice ones that
 * inject something visible into it. This list goes stale whenever an
 * extension renames its elements, and an extension that injects nothing is
 * invisible — so a clean result proves nothing, and a hit is a prompt to
 * check, never proof of cheating.
 */
const EXTENSION_SIGNATURES: { name: string; selector: string }[] = [
  { name: "Grammarly", selector: "grammarly-desktop-integration, grammarly-extension, [data-grammarly-shadow-root]" },
  { name: "Monica AI", selector: "#monica-content-root, [id^='monica-']" },
  { name: "Sider AI", selector: "#sider-ai-root, [id^='sider-']" },
  { name: "MaxAI", selector: "#USE_CHAT_GPT_AI_ROOT, [id^='MAXAI']" },
  { name: "Merlin", selector: "#merlin-root, [id^='merlin-']" },
  { name: "HARPA AI", selector: "harpa-app, #harpa-root" },
  { name: "ChatGPT sidebar", selector: "#chatgpt-sidebar, [id^='chatgpt-sidebar']" },
  { name: "Glasp", selector: "#glasp-extension-root" },
  { name: "QuillBot", selector: "quillbot-extension-portal, [id^='quillbot']" },
  { name: "Wordtune", selector: "wordtune-extension, [id^='wordtune']" },
];

/** Names of known helper extensions currently injecting into the page. */
export function detectExtensions(root: ParentNode = document): string[] {
  const found: string[] = [];
  for (const sig of EXTENSION_SIGNATURES) {
    try {
      if (root.querySelector(sig.selector)) found.push(sig.name);
    } catch { /* a bad selector must never break the exam */ }
  }
  return found;
}

/**
 * Next snapshot delay: the configured interval ±40%, so a student cannot time
 * anything around a predictable shutter. Never under 10 seconds.
 */
export function jitteredDelayMs(intervalSeconds: number, random: () => number = Math.random): number {
  const base = Math.max(10, intervalSeconds);
  const factor = 0.6 + random() * 0.8;
  return Math.round(Math.max(10, base * factor) * 1000);
}
