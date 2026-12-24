import { useState, useEffect, useRef } from "react";
import { Send, AudioLines } from "lucide-react";
import { UI } from "./shared";
import { recovery, remaining } from "./model";

export default function Coach({ ui }: { ui: UI }) {
  const { data, update, date } = ui;
  const [draft, write] = useState(""),
    [error, show] = useState(""),
    [busy, setBusy] = useState(false);
  const request = useRef<AbortController>();
  const latest = useRef(ui);
  latest.current = ui;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (data.chat.length) end.current?.scrollIntoView({ block: "nearest" });
  }, [data.chat]);
  async function send() {
    const question = draft.trim();
    if (!question || busy) return;
    const p = data.profile,
      r = recovery(data, Date.now());
    const messages = [
      ...data.chat,
      { role: "user" as const, content: question },
    ];
    const history = data.items.filter((e) =>
      ["urge", "checkin", "lapse", "attempt", "reward"].includes(e.kind),
    );
    const context = {
      date,
      name: p.name,
      reason: p.reason,
      message: p.message,
      currency: p.currency,
      cost: p.cost,
      cigarettesPerDay: p.rate,
      started: !!p.quit,
      current: remaining(r.current),
      best: remaining(r.best),
      daysFree: r.daysFree,
      estimatedSavings: r.saved,
      avoided: r.avoided,
      checkins: history.filter((e) => e.kind === "checkin").length,
      resisted: history
        .filter((e) => e.kind === "urge" && e.repeat)
        .reduce((s, e) => s + (e.c || 1), 0),
      smoked: history
        .filter((e) => e.kind === "lapse")
        .reduce((s, e) => s + e.a, 0),
      recent: history
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 20)
        .map((e) => ({
          date: e.date,
          event: e.kind,
          name: e.name.slice(0, 100),
          trigger: e.tag.slice(0, 100),
          note: e.note.slice(0, 200),
          count: e.kind === "lapse" ? e.a : undefined,
          intensityBefore: e.kind === "urge" ? e.a : undefined,
          intensityAfter: e.kind === "urge" ? e.b : undefined,
          duration: e.kind === "attempt" ? remaining(e.a) : undefined,
          passed: e.kind === "urge" ? e.repeat : undefined,
        })),
    };
    setBusy(true);
    show("");
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context, messages: messages.slice(-10) }),
        signal: controller.signal,
      });
      if (response.status === 503) {
        show(
          "Coach needs GROQ_API_KEY and GROQ_MODEL in your server settings.",
        );
        return;
      }
      if (response.status === 429) {
        show("Give it a moment and try again.");
        return;
      }
      if (!response.ok) throw Error();
      const { review } = await response.json();
      if (!review || controller.signal.aborted) throw Error();
      latest.current.update({
        ...latest.current.data,
        chat: [
          ...messages,
          { role: "assistant" as const, content: review },
        ].slice(-100),
      });
      write("");
    } catch {
      show("Coach couldn’t connect. Try again or use Craving help above.");
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }
  return (
    <div className="coach">
      <h1>Coach</h1>
      <div className="thread" aria-live="polite">
        {!data.chat.length && (
          <>
            <AudioLines size={44} />
            <h2>Talk straight.</h2>
            <p>What are you telling yourself right now?</p>
            {[
              "I want just one cigarette.",
              "Where am I slipping up?",
              "Give me a plan for tonight.",
            ].map((q) => (
              <button key={q} onClick={() => write(q)}>
                {q}
              </button>
            ))}
          </>
        )}
        {data.chat.map((m, i) => (
          <p key={i} className={m.role}>
            {m.content}
          </p>
        ))}
        {busy && <small>Thinking…</small>}
        {error && <p role="alert">{error}</p>}
        <div ref={end} />
      </div>
      <small>
        Sending shares your name, smoking stats, reminders, 20 recent recovery
        records including notes, and 10 chat messages with Groq.
      </small>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="compose"
      >
        <input
          placeholder="Ask your coach…"
          aria-label="Message"
          maxLength={1500}
          value={draft}
          disabled={busy}
          onChange={(e) => write(e.target.value)}
        />
        <button disabled={busy || !draft.trim()} aria-label="Send">
          <Send />
        </button>
      </form>
      {data.chat.length > 0 && (
        <button
          className="link"
          disabled={busy}
          onClick={() => {
            if (confirm("Clear this conversation from this device?"))
              update({ ...data, chat: [] });
          }}
        >
          Clear conversation
        </button>
      )}
    </div>
  );
}
