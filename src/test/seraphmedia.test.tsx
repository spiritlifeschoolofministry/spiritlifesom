import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fetchSermons, filterSermons, preacherOf, toSermons, type SeraphTrack } from "@/lib/seraphmedia";
const saved = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => {
  const query = { select: () => query, not: () => query, order: () => query, limit: async () => ({ data: saved.rows, error: null }) };
  return { supabase: { from: () => query } };
});
import { mergeReplays } from "@/lib/live-replays";
import StudentMessages from "@/pages/student/Messages";
import StudentLive from "@/pages/student/Live";

const track = (slug: string, title: string, artist: string): SeraphTrack => ({
  slug, title, artist, duration: "1:00:00", image_url: null, published_at: "2026-12-06",
});

const TRACKS = [
  track("a", "More Than Conquerors", "Prophet Cherub Obadare"),
  track("b", "Raising Children", "Pastor Folakemi Obadare"),
  track("c", "Honouring Obadare", "Someone Else"),
];

const answer = (data: SeraphTrack[], total = data.length) =>
  new Response(JSON.stringify({ data, total }), { status: 200 });

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StudentMessages />
    </QueryClientProvider>,
  );

afterEach(() => vi.unstubAllGlobals());

describe("seraphmedia sermons", () => {
  it("recognises the preachers however their names are written", () => {
    expect(preacherOf("PROPHET CHERUB  OBADARE")).toBe("cherub");
    expect(preacherOf("Prophet Cherub Obadare Felix")).toBe("cherub");
    expect(preacherOf("Pastor Folakemi Obadare")).toBe("folakemi");
    expect(preacherOf("Someone Else")).toBeNull();
    expect(preacherOf(null)).toBeNull();
  });

  it("drops other preachers and repeats", () => {
    expect(toSermons([...TRACKS, TRACKS[0]]).map((s) => s.slug)).toEqual(["a", "b"]);
  });

  it("filters by words in any order and by preacher", () => {
    const sermons = toSermons(TRACKS);
    expect(filterSermons(sermons, "obadare conquerors", "all").map((s) => s.slug)).toEqual(["a"]);
    expect(filterSermons(sermons, "", "folakemi").map((s) => s.slug)).toEqual(["b"]);
  });

  it("loads every page", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      new URL(url).searchParams.get("page") === "1" ? answer([TRACKS[0]], 51) : answer([TRACKS[1]], 51));
    vi.stubGlobal("fetch", fetchMock);
    expect((await fetchSermons()).map((s) => s.slug)).toEqual(["a", "b"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("Messages page", () => {
  it("opens one player at a time, with a credit link", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => answer(TRACKS)));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Listen to More Than Conquerors" }));
    expect(screen.getByTitle("Player: More Than Conquerors")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open on seraphmedia/i })).toHaveAttribute(
      "href", "https://www.seraphmedia.com.ng/audio/a");
    fireEvent.click(screen.getByRole("button", { name: "Listen to Raising Children" }));
    expect(screen.queryByTitle("Player: More Than Conquerors")).toBeNull();
    expect(screen.getByTitle("Player: Raising Children")).toBeInTheDocument();
  });

  it("says the messages are not class recordings", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => answer(TRACKS)));
    renderPage();
    expect(screen.getByText(/not class recordings/)).toBeInTheDocument();
    await screen.findByText("More Than Conquerors");
  });

  it("offers a retry when Seraphmedia is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    renderPage();
    expect(await screen.findByRole("button", { name: "Try again" }, { timeout: 4000 })).toBeInTheDocument();
  });
});

describe("Live page", () => {
  const renderLive = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StudentLive />
      </QueryClientProvider>,
    );

  it("shows the school's player and chat, and lists replays", async () => {
    const replay = { id: "r1", title: "Friday class", started_at: "2026-12-25T15:00:00Z", duration: "0:48:05", audio_url: "https://media.seraphmedia.com.ng/x.mp3" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [replay] }))));
    renderLive();
    expect(screen.getByTitle(/^Live player/)).toHaveAttribute("src", expect.stringContaining("/embed/live/p-30c873a5e5"));
    expect(screen.getByRole("heading", { name: "Live chat" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Replay: Friday class")).toHaveAttribute("src", replay.audio_url);
  });

  it("says so when there are no replays", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [] }))));
    renderLive();
    expect(await screen.findByText(/No replays right now/)).toBeInTheDocument();
  });
});

describe("mergeReplays", () => {
  const replay = (id: string, started_at: string, audio_url: string) => ({ id, title: id, started_at, duration: null, audio_url });

  it("prefers our copy, matched by id or start time, newest first", () => {
    const merged = mergeReplays(
      [replay("a", "2026-12-20T10:00:00Z", "ours"), replay("b", "2026-12-21T10:00:00Z", "ours")],
      [replay("a", "2026-12-20T10:00:00Z", "theirs"), replay("x", "2026-12-21T10:00:00+00:00", "theirs"), replay("c", "2026-12-22T10:00:00Z", "theirs")],
    );
    expect(merged.map((r) => [r.id, r.audio_url])).toEqual([["c", "theirs"], ["b", "ours"], ["a", "ours"]]);
  });

  it("uses our name for a replay not copied yet", () => {
    const merged = mergeReplays([], [replay("c", "2026-12-22T10:00:00Z", "theirs")], [], [{ id: "c", started_at: null, title: "Faith, part 1" }]);
    expect(merged[0].title).toBe("Faith, part 1");
  });

  it("leaves out tests and deleted replays that Seraphmedia still lists", () => {
    const merged = mergeReplays(
      [],
      [replay("a", "2026-12-20T10:00:00Z", "theirs"), replay("x", "2026-12-21T10:00:00Z", "theirs"), replay("c", "2026-12-22T10:00:00Z", "theirs")],
      [{ id: "a", started_at: null }, { id: "b", started_at: "2026-12-21T10:00:00+00:00" }],
    );
    expect(merged.map((r) => r.id)).toEqual(["c"]);
  });
});
