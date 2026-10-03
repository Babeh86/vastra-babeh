import { useEffect, useRef, useState } from "react";
import {
  Robot,
  SidebarSimple,
  Sidebar as SidebarIcon,
  PaperPlaneTilt,
  Trash,
  X,
} from "@phosphor-icons/react";
import { Button, Textarea } from "@ozwals/ui";
import { cn } from "@ozwals/utils";
import { useShellUi } from "./shell-context";

type AgentMessage = { id: string; role: "user" | "agent"; text: string; at: Date };

/** Domain-free — "summarise this page", not "summarise this quotation": the shell has to seed other products. */
const SUGGESTIONS = ["Summarise this page", "What changed recently?", "Explain this screen"];

/** How long the canned reply takes to arrive — long enough to read as work. */
const REPLY_DELAY_MS = 500;

/**
 * The assistant panel: no backend answers here, and it says so.
 *
 * This starter has no model behind the shell yet, so every reply is the same
 * canned line rather than an invented answer — a demo assistant that
 * confidently makes things up is worse than one that admits what it is. Wire
 * a real backend in by replacing `send`'s canned reply with an actual call.
 *
 * Two modes: **undocked** floats over the page for a quick question;
 * **docked** becomes a real column of the layout so the page reflows beside
 * it.
 */
export function AgentPanel() {
  const { agentOpen, setAgentOpen, agentDocked, setAgentDocked } = useShellUi();
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pending]);

  useEffect(() => {
    if (!agentOpen || agentDocked) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAgentOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [agentOpen, agentDocked, setAgentOpen]);

  function append(role: AgentMessage["role"], text: string) {
    setMessages((prev) => [
      ...prev,
      { id: `${role}-${prev.length}-${Date.now()}`, role, text, at: new Date() },
    ]);
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    append("user", trimmed);
    setDraft("");
    setPending(true);
    window.setTimeout(() => {
      append(
        "agent",
        "There's no assistant connected in this project yet — this is a placeholder reply, not a real answer.",
      );
      setPending(false);
    }, REPLY_DELAY_MS);
  }

  const body = (
    <>
      <header className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-[var(--radius-button)] bg-primary/10 text-primary">
          <Robot className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">Assistant</p>
        </div>
        {messages.length > 0 ? (
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => setMessages([])}
            aria-label="Clear conversation"
            title="Clear"
          >
            <Trash />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="iconSm"
          onClick={() => setAgentDocked(!agentDocked)}
          aria-pressed={agentDocked}
          aria-label={agentDocked ? "Undock panel" : "Dock panel"}
          title={agentDocked ? "Undock" : "Dock"}
        >
          {agentDocked ? <SidebarIcon /> : <SidebarSimple />}
        </Button>
        <Button
          variant="ghost"
          size="iconSm"
          onClick={() => setAgentOpen(false)}
          aria-label="Close panel"
          title="Close"
        >
          <X />
        </Button>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="pt-2">
            <p className="text-sm font-medium text-foreground">No assistant is configured</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              This panel is a UI placeholder — there is no model behind it in this project. Anything
              you send back gets a canned reply that says so.
            </p>
            <div className="mt-4 space-y-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  className="w-full rounded-[var(--radius-button)] border border-border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-interactive-hover hover:text-foreground"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex flex-col gap-1",
                message.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap rounded-[var(--radius-card)] px-3 py-2 text-xs leading-5",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-surface-muted text-foreground",
                )}
              >
                {message.text}
              </div>
              <span className="px-1 text-[10px] text-muted-foreground">
                {message.at.toLocaleTimeString()}
              </span>
            </div>
          ))
        )}

        {pending ? (
          <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground" />
            Thinking…
          </div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-border p-3">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send(draft);
            }
          }}
          placeholder="Ask something (no assistant is connected)"
          rows={2}
          className="resize-none text-xs"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[10px] text-muted-foreground">
            Replies are placeholders — no backend is wired up.
          </span>
          <Button size="sm" disabled={!draft.trim() || pending} onClick={() => send(draft)}>
            <PaperPlaneTilt />
            Send
          </Button>
        </div>
      </div>
    </>
  );

  if (agentDocked) {
    return agentOpen ? (
      <aside
        aria-label="Assistant"
        className="hidden w-96 shrink-0 flex-col border-l border-border bg-surface lg:flex"
      >
        <div className="sticky top-0 flex h-screen flex-col">{body}</div>
      </aside>
    ) : null;
  }

  return (
    <aside
      aria-label="Assistant"
      {...(!agentOpen ? { inert: "" } : {})}
      className={cn(
        "fixed inset-y-0 right-0 z-40 flex w-full max-w-96 flex-col border-l border-border bg-surface shadow-2xl transition-transform duration-300",
        agentOpen ? "translate-x-0" : "pointer-events-none translate-x-full",
      )}
    >
      {body}
    </aside>
  );
}
