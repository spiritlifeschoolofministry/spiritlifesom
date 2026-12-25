import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pin, Send } from "lucide-react";
import { Panel, Pill, SectionTitle } from "@/components/redesign/student-pages/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { edgeErrorMessage } from "@/lib/edge-error";
import { LIVE_PAGE_URL, LIVE_STATUS_MS, fetchChat, fetchLiveStatus, type ChatMessage } from "@/lib/seraphmedia";

const MAX_TEXT = 500;
const POLL_MS = 6000;
const OFFLINE = "Your message didn't send. Check your connection and try again.";

const time = (at: string) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * The school's live chat: one conversation shared with Seraphmedia. Messages
 * are read from its public API and sent through the live-chat-send function.
 * Open only while on air, and shows only the current broadcast's messages.
 */
const LiveChat = () => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Sent from here but not in the feed yet, which runs a few seconds behind. */
  const [mine, setMine] = useState<ChatMessage[]>([]);
  // Kept while a message is being retried, so it can never be posted twice.
  const attempt = useRef<{ id: string; text: string } | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const atBottom = useRef(true);

  const { data: status, isError: statusFailed } = useQuery({
    queryKey: ["seraphmedia", "live"],
    queryFn: ({ signal }) => fetchLiveStatus(signal),
    refetchInterval: LIVE_STATUS_MS,
    retry: 1,
  });
  // If the status can't be read, leave the chat open: sending is refused off air anyway.
  const open = status ? status.on_air : statusFailed;
  const since = status?.since ?? 0;

  const { data, isPending, isError } = useQuery({
    queryKey: ["seraphmedia", "chat"],
    queryFn: ({ signal }) => fetchChat(signal),
    // React Query stops this while the tab is in the background.
    refetchInterval: POLL_MS,
    enabled: open,
    retry: 1,
  });

  const feed = (data?.messages ?? []).filter((m) => Date.parse(m.at) >= since);
  const known = new Set(feed.map((m) => m.id));
  const messages = [...feed, ...mine.filter((m) => !known.has(m.id))];
  const lastId = messages.at(-1)?.id;

  // The next broadcast starts with an empty chat.
  useEffect(() => {
    if (!open) setMine([]);
  }, [open]);

  useEffect(() => {
    // Follow new messages, unless the reader has scrolled up.
    if (atBottom.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [lastId]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    if (attempt.current?.text !== body) attempt.current = { id: crypto.randomUUID(), text: body };
    setSending(true);
    setError(null);
    try {
      const { data: sent, error: failed } = await supabase.functions.invoke("live-chat-send", {
        body: { client_id: attempt.current.id, text: body },
      });
      if (failed || sent?.error) {
        // No reply at all means the connection, not something the server said.
        const answered = !failed || (failed as { context?: unknown }).context instanceof Response;
        setError(answered ? await edgeErrorMessage(failed, sent, "Your message didn't send. Try again.") : OFFLINE);
        return;
      }
      if (sent?.id) {
        const message = { id: String(sent.id), author: sent.author ?? "You", is_host: false, at: new Date().toISOString(), body };
        setMine((before) => [...before.slice(-9), message]);
      }
      attempt.current = null;
      atBottom.current = true;
      setText("");
    } catch {
      setError(OFFLINE);
    } finally {
      setSending(false);
    }
  };

  if (!open) {
    return (
      <section aria-labelledby="live-chat" className="space-y-2.5">
        <SectionTitle id="live-chat">Live chat</SectionTitle>
        <Panel as="div" className="text-sm text-muted-foreground">
          {status ? "The chat opens when we go live." : "Loading the chat…"}
        </Panel>
      </section>
    );
  }

  return (
    <section aria-labelledby="live-chat" className="space-y-2.5">
      <SectionTitle id="live-chat">Live chat</SectionTitle>
      <div className="rounded-2xl border border-border bg-card">
        {data?.pinned && (
          <p className="flex items-start gap-2 border-b border-border px-3.5 py-2.5 text-sm text-foreground">
            <Pin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-label="Pinned" /> {data.pinned}
          </p>
        )}
        <ul
          ref={list}
          aria-label="Chat messages"
          aria-live="polite"
          tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget;
            atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
          }}
          className="max-h-80 min-h-32 space-y-3 overflow-y-auto px-3.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {messages.length === 0 && (
            <li className="text-sm text-muted-foreground">
              {isPending ? "Loading the chat…" : isError ? "The chat couldn't load. Trying again…" : "No messages yet."}
            </li>
          )}
          {messages.map((m) => (
            <li key={m.id} className="text-sm">
              <span className="flex items-center gap-1.5">
                <span className="font-bold text-foreground">{m.author}</span>
                {m.is_host && <Pill tone="info">Host</Pill>}
                <span className="text-xs text-muted-foreground">{time(m.at)}</span>
              </span>
              <span className="whitespace-pre-wrap text-foreground [overflow-wrap:anywhere]">{m.body}</span>
            </li>
          ))}
        </ul>
        <form onSubmit={send} className="flex gap-2 border-t border-border p-2.5">
          <Input
            aria-label="Write a message"
            aria-describedby="live-chat-note"
            placeholder="Write a message"
            autoComplete="off"
            maxLength={MAX_TEXT}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            className="h-11 rounded-xl"
          />
          <Button type="submit" className="h-11 w-11 shrink-0 rounded-xl p-0" disabled={!text.trim() || sending} aria-label={sending ? "Sending" : "Send"}>
            <Send className="h-[18px] w-[18px]" aria-hidden="true" />
          </Button>
        </form>
        {error && <p role="alert" className="px-3.5 pb-2.5 text-sm text-destructive dark:text-red-300">{error}</p>}
      </div>
      <p id="live-chat-note" className="text-xs text-muted-foreground">
        This chat is public and shared with{" "}
        <a href={LIVE_PAGE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline-offset-2 hover:underline">
          Seraphmedia
        </a>
        . You appear as your first name and last initial.
      </p>
    </section>
  );
};

export default LiveChat;
