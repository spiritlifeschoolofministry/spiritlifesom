import { useEffect, useState } from "react";
import { BellRing, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enablePush, getPushState, pushStateHint, type PushState } from "@/lib/push";

const DISMISSED_KEY = "slsm.push.prompt.dismissed";
const QUIET_MS = 30 * 24 * 60 * 60 * 1000;

const dismissedRecently = () => {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISSED_KEY) ?? 0) < QUIET_MS;
  } catch {
    return false;
  }
};

/**
 * Invites a student to turn on push for this device. The switch itself lives in
 * the bell and on Profile, where few people find it. Shown only where push can
 * be turned on, and not again for 30 days once closed.
 */
const PushPrompt = () => {
  const [state, setState] = useState<PushState | null>(null);
  const [hidden, setHidden] = useState(dismissedRecently);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    getPushState().then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, []);

  if (hidden || (state !== "off" && state !== "needs-install")) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Private browsing: it simply comes back next visit.
    }
    setHidden(true);
  };

  const turnOn = async () => {
    setBusy(true);
    try {
      const next = await enablePush();
      setState(next);
      if (next === "on") toast.success("Notifications are on for this device");
      else if (next === "blocked") toast.error(pushStateHint("blocked"));
    } catch (err) {
      console.error("Push prompt error:", err);
      toast.error(err instanceof Error ? err.message : "Could not turn on notifications");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Turn on notifications" className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-primary">
        <BellRing className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-bold text-foreground">Get alerts on this device</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {pushStateHint(state) ?? "Know when we go live, and when there is news about your exams, tasks and fees, even with the portal closed."}
        </p>
        {state === "off" && (
          <Button className="mt-2.5 h-11 rounded-xl" onClick={turnOn} disabled={busy}>
            {busy ? "Turning on…" : "Turn on alerts"}
          </Button>
        )}
      </div>
      <button
        type="button"
        aria-label="Not now"
        onClick={dismiss}
        className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
};

export default PushPrompt;
