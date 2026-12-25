import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { controlRefusal, isStudioUrl } from "../../supabase/functions/_shared/live-control";
import { isTestTitle as serverRule } from "../../supabase/functions/_shared/seraphmedia";
import { isTestTitle } from "@/lib/seraphmedia";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
import AdminGoLive from "@/pages/admin/GoLive";

const STUDIO = "https://www.seraphmedia.com.ng/embed/studio/p-30c873a5e5#once";

describe("control rules", () => {
  it("explains why it can't go live", () => {
    expect(controlRefusal("start", 409, "daily_limit").error).toMatch(/hours/);
    expect(controlRefusal("start", 409, "new_reason").error).toMatch(/can't go live/);
    expect(controlRefusal("end", 409).error).toBe("You are already off air.");
    // A key problem must not look like the admin's own session failing.
    expect(controlRefusal("start", 401).status).toBe(502);
  });

  it("only accepts Seraphmedia's own studio", () => {
    expect(isStudioUrl(STUDIO)).toBe(true);
    for (const url of ["https://evil.example/embed/studio/x", "https://www.seraphmedia.com.ng/login", "javascript:alert(1)", null]) {
      expect(isStudioUrl(url)).toBe(false);
    }
  });

  it("agrees with the server about what is a test", () => {
    for (const title of ["Test", " testing 2 ", "Testimony night", "", "Sound check"]) expect(isTestTitle(title)).toBe(serverRule(title));
  });
});

describe("Go Live page", () => {
  const show = (on_air = false) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { on_air, live_since: null } }))));
    render(<MemoryRouter><QueryClientProvider client={new QueryClient()}><AdminGoLive /></QueryClientProvider></MemoryRouter>);
  };
  const openStudio = async () => {
    fireEvent.change(screen.getByLabelText("Broadcast name"), { target: { value: " Sunday service " } });
    fireEvent.click(screen.getByRole("button", { name: "Open the studio" }));
    return (await screen.findByTitle("Live studio")) as HTMLIFrameElement;
  };
  const tell = (frame: HTMLIFrameElement, state: string, origin = "https://www.seraphmedia.com.ng") =>
    act(() => {
      window.dispatchEvent(new MessageEvent("message", { origin, source: frame.contentWindow, data: { source: "seraphmedia-studio", state } }));
    });

  beforeEach(() => invoke.mockReset());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("asks for a studio link only when pressed, then follows the studio", async () => {
    invoke.mockResolvedValue({ data: { studio_url: STUDIO }, error: null });
    show();
    expect(invoke).not.toHaveBeenCalled();
    const frame = await openStudio();
    expect(invoke).toHaveBeenCalledWith("live-control", { body: { action: "start", title: "Sunday service" } });
    expect(frame).toHaveAttribute("src", STUDIO);
    expect(frame).toHaveAttribute("allow", expect.stringContaining("microphone"));

    tell(frame, "live", "https://evil.example");
    expect(screen.getByText("Off air")).toBeInTheDocument();
    tell(frame, "live");
    expect(screen.getByText("On air")).toBeInTheDocument();
    // A failed reconnection is still held by the studio, so it must stay open.
    tell(frame, "error");
    expect(screen.queryByRole("button", { name: "Close the studio" })).toBeNull();
    tell(frame, "ended");
    expect(screen.queryByTitle("Live studio")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(/broadcast has ended/);
    expect(screen.getByLabelText("Broadcast name")).toBeInTheDocument();
  });

  it("asks before a link takes you away while on air", async () => {
    invoke.mockResolvedValue({ data: { studio_url: STUDIO }, error: null });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    show();
    tell(await openStudio(), "live");
    expect(fireEvent.click(screen.getByRole("link", { name: "Live Replays" }))).toBe(false);
    expect(confirm).toHaveBeenCalled();
  });

  it("shows why it could not start", async () => {
    invoke.mockResolvedValue({ data: { error: "Today's broadcast hours on Seraphmedia are used up." }, error: null });
    show();
    fireEvent.change(screen.getByLabelText("Broadcast name"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Open the studio" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/hours/);
  });

  it("stops a broadcast started elsewhere, after confirming", async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });
    show(true);
    fireEvent.click(await screen.findByRole("button", { name: "Stop the broadcast" }));
    expect(invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Stop the broadcast" }).at(-1)!);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("live-control", { body: { action: "end" } }));
  });
});
