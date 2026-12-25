import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { authorRef, cleanText, publicName, refusal } from "../../supabase/functions/_shared/live-chat";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
import LiveChat from "@/components/student/LiveChat";

describe("what leaves the portal", () => {
  it("shortens a name to first name and initial", () => {
    expect(publicName("Ada", "Lovelace")).toBe("Ada L.");
    expect(publicName(" Ọlájídé Michael ", "ọlaopa")).toBe("Ọlájídé Ọ.");
    expect(publicName("Ada", null)).toBe("Ada");
    expect(publicName("<b>", "x")).toBe("b X.");
    expect(publicName("123", "Smith")).toBe("Student");
  });

  it("cleans the text and refuses empty or long messages", () => {
    expect(cleanText("  Amen! \u202E ")).toBe("Amen!");
    expect(cleanText("   ")).toBeNull();
    expect(cleanText("x".repeat(501))).toBeNull();
    expect(cleanText({})).toBeNull();
  });

  it("gives each person a stable code that is not their id", async () => {
    const id = "b4396a01-6b8b-4c31-b470-6d3788386161";
    expect(await authorRef(id)).toBe(await authorRef(id));
    expect(await authorRef(id)).toMatch(/^[0-9a-f]{32}$/);
    expect(await authorRef(id)).not.toBe(await authorRef(id.replace("b", "c")));
  });

  it("never passes on a key problem as the student's fault", () => {
    expect(refusal(401).status).toBe(502);
    expect(refusal(409).error).toMatch(/when we go live/);
  });
});

describe("LiveChat", () => {
  const feed = (data: unknown[] = [], on_air = true) =>
    vi.stubGlobal("fetch", vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes("/chat")
        ? { pinned: "Welcome", data }
        : { data: { on_air, live_since: on_air ? "2026-12-25T14:59:00+0000" : null } },
    ))));
  const show = () =>
    render(<QueryClientProvider client={new QueryClient()}><LiveChat /></QueryClientProvider>);
  const write = async (text: string) => {
    fireEvent.change(await screen.findByLabelText("Write a message"), { target: { value: text } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
  };

  beforeEach(() => invoke.mockReset());
  afterEach(() => vi.unstubAllGlobals());

  it("shows messages oldest first, as plain text", async () => {
    feed([
      { id: 2, author: "Host", is_host: true, at: "2026-12-25T15:01:00Z", body: "<b>Hello</b>" },
      { id: 1, author: "Ada L.", is_host: false, at: "2026-12-25T15:00:00Z", body: "First" },
    ]);
    show();
    expect(await screen.findByText("<b>Hello</b>")).toBeInTheDocument();
    expect(screen.getByText("Welcome")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("First");
  });

  it("leaves out messages from an earlier broadcast", async () => {
    feed([
      { id: 2, author: "Ada L.", is_host: false, at: "2026-12-25T15:00:00Z", body: "Now" },
      { id: 1, author: "Ada L.", is_host: false, at: "2026-12-25T14:00:00Z", body: "Before" },
    ]);
    show();
    expect(await screen.findByText("Now")).toBeInTheDocument();
    expect(screen.queryByText("Before")).toBeNull();
  });

  it("closes when the broadcast ends", async () => {
    const message = [{ id: 1, author: "Ada L.", is_host: false, at: "2026-12-25T15:00:00Z", body: "Hi" }];
    feed(message);
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><LiveChat /></QueryClientProvider>);
    expect(await screen.findByText("Hi")).toBeInTheDocument();
    feed(message, false);
    await client.refetchQueries({ queryKey: ["seraphmedia", "live"] });
    expect(await screen.findByText("The chat opens when we go live.")).toBeInTheDocument();
    expect(screen.queryByText("Hi")).toBeNull();
    expect(screen.queryByLabelText("Write a message")).toBeNull();
  });

  it("sends, clears the box and shows the message at once", async () => {
    feed();
    invoke.mockResolvedValue({ data: { id: "9", author: "Ada L." }, error: null });
    show();
    await write("Amen!");
    expect(await screen.findByText("Amen!")).toBeInTheDocument();
    expect(screen.getByLabelText("Write a message")).toHaveValue("");
  });

  it("blames the connection in plain words when nothing answers", async () => {
    feed();
    invoke.mockResolvedValue({ data: null, error: Object.assign(new Error("Failed to send a request to the Edge Function"), { context: new TypeError("offline") }) });
    show();
    await write("Amen!");
    expect(await screen.findByRole("alert")).toHaveTextContent(/Check your connection/);
  });

  it("keeps the text on failure and retries under the same id", async () => {
    feed();
    invoke.mockResolvedValueOnce({ data: { error: "The chat opens when we go live." }, error: null })
      .mockResolvedValueOnce({ data: { id: "9", author: "Ada L." }, error: null });
    show();
    await write("Amen!");
    expect(await screen.findByRole("alert")).toHaveTextContent("The chat opens when we go live.");
    expect(screen.getByLabelText("Write a message")).toHaveValue("Amen!");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(2));
    expect(invoke.mock.calls[1][1].body.client_id).toBe(invoke.mock.calls[0][1].body.client_id);
  });
});
