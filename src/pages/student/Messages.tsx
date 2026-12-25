import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Headphones, Play, Search, X } from "lucide-react";
import { EmptyCard, ScreenHeader } from "@/components/redesign/student-pages/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PREACHERS,
  SERAPHMEDIA_URL,
  fetchSermons,
  filterSermons,
  sermonEmbedUrl,
  sermonPageUrl,
  type PreacherId,
} from "@/lib/seraphmedia";

const STEP = 20;
const HOUR = 60 * 60 * 1000;

const formatDate = (date: string | null) =>
  date ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

/** Sermons from Seraphmedia, played on the page through its embedded player. */
const StudentMessages = () => {
  const [search, setSearch] = useState("");
  const [preacher, setPreacher] = useState<PreacherId | "all">("all");
  const [shown, setShown] = useState(STEP);
  // One player at a time, so two sermons can never talk over each other.
  const [open, setOpen] = useState<{ slug: string; dark: boolean } | null>(null);

  const { data: sermons = [], isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["seraphmedia", "sermons"],
    queryFn: ({ signal }) => fetchSermons(signal),
    staleTime: HOUR,
    gcTime: 6 * HOUR,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const matches = useMemo(() => filterSermons(sermons, search, preacher), [sermons, search, preacher]);

  const changeSearch = (value: string) => {
    setSearch(value);
    setShown(STEP);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <ScreenHeader
        title="Messages"
        description={
          <>
            Messages by Prophet Cherub Obadare and Pastor Folakemi Obadare, for your personal growth and
            edification. These are not class recordings. From{" "}
            <a href={SERAPHMEDIA_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
              Seraphmedia
            </a>
            .
          </>
        }
      />

      {isPending ? (
        <div className="space-y-3" role="status" aria-label="Loading messages">
          <Skeleton className="h-11 rounded-xl" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : isError && !sermons.length ? (
        <EmptyCard icon={<Headphones className="h-6 w-6" aria-hidden="true" />} title="Messages couldn't load">
          <p>Check your connection and try again.</p>
          <Button className="mt-3" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Trying…" : "Try again"}
          </Button>
        </EmptyCard>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row" role="search">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Search messages"
                placeholder="Search by title"
                value={search}
                onChange={(e) => changeSearch(e.target.value)}
                className="h-11 rounded-xl bg-card pl-9 pr-11"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => changeSearch("")}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <Select
              value={preacher}
              onValueChange={(value) => {
                setPreacher(value as PreacherId | "all");
                setShown(STEP);
              }}
            >
              <SelectTrigger className="h-11 w-full rounded-xl bg-card sm:w-[240px]" aria-label="Filter by preacher">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Both preachers</SelectItem>
                {PREACHERS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="text-xs text-muted-foreground" role="status">
            {matches.length === 1 ? "1 message" : `${matches.length} messages`}
          </p>

          {matches.length === 0 ? (
            <EmptyCard icon={<Search className="h-6 w-6" aria-hidden="true" />} title="No messages found">
              Try a different word or preacher.
            </EmptyCard>
          ) : (
            <ul className="grid gap-2.5" aria-label="Messages">
              {matches.slice(0, shown).map((s) => {
                const isOpen = open?.slug === s.slug;
                return (
                  <li key={s.slug} className="rounded-2xl border border-border bg-card p-3">
                    <div className="flex items-center gap-3">
                      {s.image_url ? (
                        <img src={s.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-[10px] bg-muted object-cover" />
                      ) : (
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-primary">
                          <Headphones className="h-6 w-6" aria-hidden="true" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="text-sm font-bold text-foreground">{s.title}</h2>
                        <p className="text-xs text-muted-foreground">{s.artist}</p>
                        <p className="text-xs text-muted-foreground">
                          {[formatDate(s.published_at), s.duration].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={isOpen ? `Close player for ${s.title}` : `Listen to ${s.title}`}
                        onClick={() =>
                          setOpen(isOpen ? null : { slug: s.slug, dark: document.documentElement.classList.contains("dark") })
                        }
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {isOpen ? <X className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
                      </button>
                    </div>
                    {isOpen && (
                      <div className="mt-3">
                        <iframe
                          src={sermonEmbedUrl(s.slug, open.dark)}
                          title={`Player: ${s.title}`}
                          height={172}
                          allow="autoplay; encrypted-media"
                          className="w-full rounded-xl border-0"
                        />
                        <a
                          href={sermonPageUrl(s.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          Open on Seraphmedia <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {matches.length > shown && (
            <Button variant="outline" className="h-11 w-full rounded-xl" onClick={() => setShown((n) => n + STEP)}>
              Show more
            </Button>
          )}
        </>
      )}
    </div>
  );
};

export default StudentMessages;
