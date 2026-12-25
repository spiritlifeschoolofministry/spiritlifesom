import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Panel, ScreenHeader, SectionTitle } from "@/components/redesign/student-pages/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import LiveChat from "@/components/student/LiveChat";
import LivePlayer from "@/components/student/LivePlayer";
import PushPrompt from "@/components/student/PushPrompt";
import { fetchAllReplays } from "@/lib/live-replays";

const MINUTE = 60 * 1000;
const STEP = 10;

const formatDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : null;

/** The school's Seraphmedia channel: live player, shared chat and replays. */
const StudentLive = () => {

  const [shown, setShown] = useState(STEP);

  const { data: replays = [], isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["seraphmedia", "replays"],
    queryFn: ({ signal }) => fetchAllReplays(signal),
    staleTime: 2 * MINUTE,
    refetchInterval: 5 * MINUTE,
    retry: 1,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <ScreenHeader title="Live" description="Listen when the school is on air, and catch up on recent broadcasts." />

      <PushPrompt />

      <LivePlayer />

      <LiveChat />

      <section aria-labelledby="live-replays" className="space-y-2.5">
        <SectionTitle id="live-replays">Replays</SectionTitle>
        {isPending ? (
          <Skeleton className="h-24 rounded-2xl" />
        ) : isError && !replays.length ? (
          <Panel as="div" className="text-sm text-muted-foreground">
            <p>Replays couldn't load.</p>
            <Button variant="outline" className="mt-3" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? "Trying…" : "Try again"}
            </Button>
          </Panel>
        ) : replays.length === 0 ? (
          <Panel as="div" className="text-sm text-muted-foreground">
            No replays right now. They appear here after a broadcast.
          </Panel>
        ) : (
          <ul className="grid gap-2.5" aria-label="Replays">
            {replays.slice(0, shown).map((r) => (
              <li key={r.id} className="space-y-2 rounded-2xl border border-border bg-card p-3.5">
                <h3 className="text-sm font-bold text-foreground">{r.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {[formatDate(r.started_at), r.duration].filter(Boolean).join(" · ")}
                </p>
                <audio src={r.audio_url ?? undefined} controls preload="none" aria-label={`Replay: ${r.title}`} className="h-10 w-full" />
              </li>
            ))}
          </ul>
        )}
        {replays.length > shown && (
          <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => setShown((n) => n + STEP)}>
            Show more
          </Button>
        )}
      </section>
    </div>
  );
};

export default StudentLive;
