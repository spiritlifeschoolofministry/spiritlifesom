import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = vi.hoisted(() => ({ getPushState: vi.fn(), enablePush: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/push", async (original) => ({ ...(await original<typeof import("@/lib/push")>()), ...push }));
import PushPrompt from "@/components/student/PushPrompt";

describe("PushPrompt", () => {
  beforeEach(() => {
    localStorage.clear();
    push.getPushState.mockReset().mockResolvedValue("off");
    push.enablePush.mockReset().mockResolvedValue("on");
  });

  it("turns push on and goes away", async () => {
    render(<PushPrompt />);
    fireEvent.click(await screen.findByRole("button", { name: "Turn on alerts" }));
    await waitFor(() => expect(screen.queryByText("Get alerts on this device")).toBeNull());
    expect(push.enablePush).toHaveBeenCalledOnce();
  });

  it("stays closed once dismissed", async () => {
    const { unmount } = render(<PushPrompt />);
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    unmount();
    render(<PushPrompt />);
    await waitFor(() => expect(push.getPushState).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("Get alerts on this device")).toBeNull();
  });

  it("tells iPhone users to add the portal to the Home Screen", async () => {
    push.getPushState.mockResolvedValue("needs-install");
    render(<PushPrompt />);
    expect(await screen.findByText(/Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn on alerts" })).toBeNull();
  });

  it.each(["on", "blocked", "unsupported"])("shows nothing when push is %s", async (state) => {
    push.getPushState.mockResolvedValue(state);
    const { container } = render(<PushPrompt />);
    await waitFor(() => expect(push.getPushState).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
