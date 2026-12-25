import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LivePlayer from "@/components/student/LivePlayer";

const show = (on_air: boolean) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { on_air, title: "Sunday service" } }))));
  const { container } = render(<QueryClientProvider client={new QueryClient()}><LivePlayer /></QueryClientProvider>);
  return container.querySelector("audio")!;
};

describe("LivePlayer", () => {
  let play: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    play = vi.fn(async () => undefined);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play as () => Promise<void>);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("plays, then stops and goes back to the play button", async () => {
    const audio = show(true);
    expect(await screen.findByText("Sunday service")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Listen live" }));
    expect(audio.src).toContain("live.seraphmedia.com.ng/p-30c873a5e5");
    fireEvent.playing(audio);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(audio).not.toHaveAttribute("src");
    expect(screen.getByRole("button", { name: "Listen live" })).toBeInTheDocument();
    // The browser may report an error for the address we just removed.
    fireEvent.error(audio);
    expect(screen.queryByText(/Couldn't connect/)).toBeNull();
  });

  it("goes back to the play button when something else pauses it", async () => {
    const audio = show(true);
    fireEvent.click(screen.getByRole("button", { name: "Listen live" }));
    fireEvent.playing(audio);
    fireEvent.pause(audio);
    expect(screen.getByRole("button", { name: "Listen live" })).toBeInTheDocument();
    expect(await screen.findByText("Sunday service")).toBeInTheDocument();
  });

  it("shows Live as soon as the stream is heard, even if the status is behind", async () => {
    const audio = show(false);
    expect(await screen.findByText("Off air")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Listen live" }));
    fireEvent.playing(audio);
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("asks for a status no more than 20 seconds old, the same for every viewer", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_798_217_650_000);
    show(true);
    await screen.findByText("Sunday service");
    const url = new URL(vi.mocked(fetch).mock.calls[0][0] as string);
    expect(url.searchParams.get("t")).toBe(String(Math.floor(1_798_217_650_000 / 20_000)));
  });

  it("says when there is nothing to hear", async () => {
    const audio = show(false);
    fireEvent.click(screen.getByRole("button", { name: "Listen live" }));
    fireEvent.error(audio);
    expect(await screen.findByText("We're not on air right now.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Listen live" })).toBeInTheDocument();
  });
});
