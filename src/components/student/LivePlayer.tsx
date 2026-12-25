import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, Play, Radio, Square } from "lucide-react";
import { DarkPanel } from "@/components/redesign/student-pages/ui";
import { LIVE_PAGE_URL, LIVE_STATUS_MS, LIVE_STREAM_URL, fetchLiveStatus } from "@/lib/seraphmedia";
import { cn } from "@/lib/utils";

type Playback = "stopped" | "loading" | "playing" | "failed";

/**
 * Plays the school's live stream. Our own player rather than Seraphmedia's
 * embed, whose button kept showing "pause" after it had stopped the sound.
 */
const LivePlayer = () => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playback, setPlayback] = useState<Playback>("stopped");

  const { data: status } = useQuery({
    queryKey: ["seraphmedia", "live"],
    queryFn: ({ signal }) => fetchLiveStatus(signal),
    refetchInterval: LIVE_STATUS_MS,
    retry: 1,
  });

  // The status can be up to 40 seconds behind, so hearing the
  // stream counts as being live, and the button works whatever the status says.
  const live = playback === "playing" || Boolean(status?.on_air);
  const active = playback === "playing" || playback === "loading";

  /** Drops the connection: a paused live stream would come back out of date. */
  const silence = () => {
    const el = audio.current;
    if (!el) return;
    el.pause();
    el.removeAttribute("src");
    el.load();
  };

  // Leaving the page removes the element, but not always its connection.
  useEffect(() => {
    const el = audio.current;
    return () => {
      el?.pause();
      el?.removeAttribute("src");
    };
  }, []);

  const stop = () => {
    // Set here, not from the "pause" event: load() cancels that event.
    setPlayback("stopped");
    silence();
  };

  /** Paused by something else: a phone call, headphones pulled out, a media key. */
  const interrupted = () => {
    if (playback === "playing") stop();
  };

  const fail = () => {
    // Removing the address on stop can itself raise an error event.
    if (!audio.current?.getAttribute("src")) return;
    silence();
    setPlayback("failed");
  };

  const play = () => {
    const el = audio.current;
    if (!el) return;
    setPlayback("loading");
    el.src = `${LIVE_STREAM_URL}?t=${Date.now()}`;
    el.play().catch((error: unknown) => {
      // Stopping while it is still connecting rejects with AbortError.
      if ((error as DOMException)?.name !== "AbortError") fail();
    });
  };

  const line =
    playback === "loading" ? "Connecting…"
    : playback === "failed" ? (live ? "Couldn't connect. Try again." : "We're not on air right now.")
    : live ? status?.title || "On air now"
    : "We're off air. Come back when we go live.";

  return (
    <DarkPanel aria-label="Live player">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={active ? stop : play}
          aria-label={active ? "Stop" : "Listen live"}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {playback === "loading" ? (
            <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : playback === "playing" ? (
            <Square className="h-5 w-5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-xs font-bold",
              live ? "bg-red-600 text-white" : "bg-white/15 text-white/80",
            )}
          >
            <Radio className="h-3 w-3" aria-hidden="true" /> {live ? "Live" : "Off air"}
          </span>
          <h2 className="mt-1 text-base font-bold">Spirit Life School of Ministry</h2>
          <p role="status" className="text-sm text-white/75 [overflow-wrap:anywhere]">{line}</p>
        </div>
      </div>
      <a
        href={LIVE_PAGE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-white/85 hover:underline"
      >
        Streaming on Seraphmedia <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
      <audio ref={audio} preload="none" onPlaying={() => setPlayback("playing")} onPause={interrupted} onError={fail} onEnded={stop} />
    </DarkPanel>
  );
};

export default LivePlayer;
