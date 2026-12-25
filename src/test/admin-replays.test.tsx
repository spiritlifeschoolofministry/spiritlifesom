import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpc = vi.hoisted(() => vi.fn());
const invoke = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/integrations/supabase/client", () => {
  const query = { select: () => query, order: () => query, limit: async () => ({ data: [], error: null }) };
  return { supabase: { rpc, functions: { invoke }, from: () => query } };
});
import AdminReplays from "@/pages/admin/Replays";

const replay = { id: "replay-0001", title: "Friday class", started_at: "2026-12-25T15:00:00Z", duration: "0:48:05", audio_url: "https://media.seraphmedia.com.ng/x.mp3" };

describe("Admin live replays", () => {
  beforeEach(() => {
    rpc.mockReset();
    invoke.mockReset().mockResolvedValue({ data: { ok: true }, error: null });
    Object.values(toast).forEach((t) => t.mockReset());
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: [replay] }))));
    render(<QueryClientProvider client={new QueryClient()}><AdminReplays /></QueryClientProvider>);
  });
  afterEach(() => vi.unstubAllGlobals());

  const openDialog = async () => fireEvent.click(await screen.findByRole("button", { name: "Delete replay: Friday class" }));

  it("deletes only after confirming, then drops it from the list", async () => {
    rpc.mockResolvedValue({ error: null });
    await openDialog();
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete replay" }));
    await waitFor(() => expect(screen.queryByText("Friday class")).toBeNull());
    expect(rpc).toHaveBeenCalledWith("live_replay_delete", {
      p_broadcast_id: "replay-0001", p_title: "Friday class", p_started_at: replay.started_at,
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(invoke).toHaveBeenCalledWith("live-control", { body: { action: "delete_replay", broadcast_id: "replay-0001" } });
  });

  it("says so when Seraphmedia keeps its copy", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ error: null });
    invoke.mockResolvedValue({ data: { error: "no" }, error: null });
    await openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Delete replay" }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringMatching(/not from Seraphmedia/)));
    expect(screen.queryByText("Friday class")).toBeNull();
  });

  it("renames a replay", async () => {
    rpc.mockResolvedValue({ error: null });
    fireEvent.click(await screen.findByRole("button", { name: "Rename replay: Friday class" }));
    const box = screen.getByLabelText("Name");
    expect(box).toHaveValue("Friday class");
    fireEvent.change(box, { target: { value: " Faith, part 1 " } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(screen.queryByLabelText("Name")).toBeNull());
    expect(rpc).toHaveBeenCalledWith("live_replay_rename", {
      p_broadcast_id: "replay-0001", p_name: "Faith, part 1", p_started_at: replay.started_at,
    });
  });

  it("keeps the replay when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ error: { message: "no" } });
    await openDialog();
    fireEvent.click(screen.getByRole("button", { name: "Delete replay" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete replay" })).toBeEnabled());
    expect(invoke).not.toHaveBeenCalled();
    expect(screen.getAllByText("Friday class").length).toBeGreaterThan(0);
  });
});
