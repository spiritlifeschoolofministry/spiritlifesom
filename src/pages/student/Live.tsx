import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Panel, ScreenHeader, SectionTitle } from "@/components/redesign/student-pages/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import PushPrompt from "@/components/student/PushPrompt";
import { fetchAllReplays } from "@/lib/live-replays";
import { LIVE_PAGE_URL, liveEmbedUrl } from "@/lib/seraphmedia";

const MINUTE = 60 * 1000;
const STEP = 10;

const formatDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
      })
    : null;

/** The school's Seraphmedia channel: live player, read-only chat and replays. */
const StudentLive = () => {
  // Read once: changing an iframe's address would cut off whoever is listening.
  const [dark] = useState(() => document.documentElement.classList.contains("dark"));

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

      <section aria-label="Live player">
        <iframe
          src={liveEmbedUrl("live", dark)}
          title="Live player: Spirit Life School of Ministry"
          height={170}
          allow="autoplay; encrypted-media"
          className="w-full rounded-xl border-0"
        />
        <a
          href={LIVE_PAGE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          Listen and join the chat on Seraphmedia <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </section>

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

      <section aria-labelledby="live-chat" className="space-y-2.5">
        <SectionTitle id="live-chat">Live chat</SectionTitle>
        <iframe
          src={liveEmbedUrl("chat", dark)}
          title="Live chat: Spirit Life School of Ministry"
          height={440}
          loading="lazy"
          className="w-full rounded-xl border-0"
        />
      </section>
    </div>
  );
};

export default StudentLive;
