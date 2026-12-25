import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2, Mic, Square } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AdminPageHeader, StatusPill } from "@/components/redesign/admin/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { endBroadcast, startBroadcast } from "@/lib/live-control";
import { LIVE_PAGE_URL, LIVE_STATUS_MS, SERAPHMEDIA_URL, fetchLiveStatus, isTestTitle } from "@/lib/seraphmedia";

const STATUS_KEY = ["seraphmedia", "live"];

type StudioState = "ready" | "connecting" | "live" | "reconnecting" | "ended" | "error";
const STATES: StudioState[] = ["ready", "connecting", "live", "reconnecting", "ended", "error"];

/** Start, mute and stop the school's broadcast, in Seraphmedia's embedded studio. */
const AdminGoLive = () => {
  const client = useQueryClient();
  const frame = useRef<HTMLIFrameElement>(null);
  const [title, setTitle] = useState("");
  const [studioUrl, setStudioUrl] = useState<string | null>(null);
  const [studio, setStudio] = useState<{ state: StudioState; message: string; live: boolean } | null>(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [stopping, setStopping] = useState(false);

  const { data: status } = useQuery({
    queryKey: STATUS_KEY,
    queryFn: ({ signal }) => fetchLiveStatus(signal),
    refetchInterval: LIVE_STATUS_MS,
    retry: 1,
  });

  // Stays true through a dropped connection: the studio holds the broadcast until it says it ended.
  const speaking = Boolean(studio?.live);
  // The studio knows at once; Seraphmedia's status follows within a minute.
  const onAir = speaking || (Boolean(status?.on_air) && studio?.state !== "ended");

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== SERAPHMEDIA_URL || event.source !== frame.current?.contentWindow) return;
      const data = event.data as { source?: string; state?: StudioState; message?: unknown } | null;
      if (data?.source !== "seraphmedia-studio" || !data.state || !STATES.includes(data.state)) return;
      const { state } = data;
      const message = typeof data.message === "string" ? data.message : "";
      setStudio((before) => ({ state, message, live: state === "live" || (Boolean(before?.live) && state !== "ended") }));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // The microphone lives in this page: leaving it cuts the broadcast off.
  useEffect(() => {
    if (!speaking) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!window.confirm("You're on air. Leaving this page cuts off the broadcast. Leave anyway?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [speaking]);

  const open = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = title.trim();
    if (!name || opening) return;
    setOpening(true);
    setError(null);
    try {
      const { studio_url } = await startBroadcast(name);
      setStudio(null);
      setStudioUrl(studio_url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOpening(false);
    }
  };

  const stop = async () => {
    setStopping(true);
    try {
      await endBroadcast();
      toast.success("Stopping the broadcast. It ends within a few seconds.");
      setConfirming(false);
      void client.invalidateQueries({ queryKey: STATUS_KEY });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setStopping(false);
    }
  };

  const studioOpen = studioUrl !== null && studio?.state !== "ended";
  // While it is open the studio shows its own messages.
  const line = studio?.state === "ended" ? studio.message || "The broadcast has ended. The replay is being saved." : null;

  return (
    <div>
      <AdminPageHeader
        section="Reach"
        title="Go Live"
        description="Broadcast to the portal and Seraphmedia from this page."
        actions={<StatusPill tone={onAir ? "bad" : "neutral"}>{onAir ? "On air" : "Off air"}</StatusPill>}
      />
      <div className="max-w-2xl space-y-4">
        {!studioOpen && (
          <form onSubmit={open} className="space-y-4 rounded-xl border border-border bg-card p-4">
            <div className="space-y-1.5">
              <Label htmlFor="live-title">Broadcast name</Label>
              <Input
                id="live-title"
                value={title}
                maxLength={120}
                autoComplete="off"
                aria-describedby="live-title-note"
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                className="h-11"
              />
              <p id="live-title-note" className="text-xs text-muted-foreground">
                {isTestTitle(title)
                  ? "This is a test: nobody is alerted and no replay is kept."
                  : "Students see this name in their alerts, and the replay keeps it. Use \"Test\" to try things without alerting anyone."}
              </p>
            </div>
            <Button type="submit" className="h-11 gap-2" disabled={!title.trim() || opening || onAir}>
              {opening ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
              {opening ? "Opening…" : "Open the studio"}
            </Button>
            <p className="text-xs text-muted-foreground">
              {onAir ? "A broadcast is already on air. Stop it before starting another." : "You're not on air until you press Start in the studio."}
            </p>
          </form>
        )}

        {error && <p role="alert" className="text-sm text-destructive dark:text-red-300">{error}</p>}
        <p role="status" className="text-sm font-semibold text-foreground empty:hidden">{line}</p>

        {studioOpen && (
          <>
            <iframe
              ref={frame}
              src={studioUrl}
              title="Live studio"
              height={420}
              allow="microphone; screen-wake-lock"
              className="w-full rounded-xl border-0"
            />
            <p className="text-sm text-muted-foreground">
              Keep this page open while you're on air. If the connection drops, the broadcast is held for 5 minutes.
            </p>
            {!speaking && studio?.state !== "connecting" && (
              <Button variant="outline" className="h-11" onClick={() => { setStudioUrl(null); setStudio(null); }}>
                Close the studio
              </Button>
            )}
          </>
        )}

        {onAir && (
          <Button variant="destructive" className="h-11 gap-2" onClick={() => setConfirming(true)}>
            <Square className="h-4 w-4 fill-current" aria-hidden="true" /> Stop the broadcast
          </Button>
        )}

        <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-primary">
          <Link to="/admin/replays" className="inline-flex min-h-[44px] items-center hover:underline">Live Replays</Link>
          <a href={LIVE_PAGE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 hover:underline">
            Open on Seraphmedia <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Stop the broadcast?"
        description={<p>It ends for everyone listening, on the portal and on Seraphmedia.</p>}
        confirmLabel="Stop the broadcast"
        variant="destructive"
        loading={stopping}
        onConfirm={stop}
      />
    </div>
  );
};

export default AdminGoLive;
