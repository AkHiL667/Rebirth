import { ReactNode, useEffect, useRef, useMemo } from "react";
import { X, Check } from "lucide-react";
import { Data, Draft, Entry, habitStatus, day } from "./model";
export type UI = {
  data: Data;
  now: number;
  date: string;
  money: (v: number) => string;
  open: (name: string, item?: Entry) => void;
  update: (data: Data) => void;
  add: (entry: Draft) => void;
  go: (name: string) => void;
};
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}
export function Bar({ value, max }: { value: number; max: number }) {
  return (
    <progress
      value={Math.min(value, max)}
      max={max || 1}
      aria-label="Progress"
    />
  );
}
export function Metric({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="metric">
      <small>{label}</small>
      <strong>{children}</strong>
    </div>
  );
}
export function Chart({ rows, unit }: { rows: Entry[]; unit: string }) {
  const list = rows
    .filter((e) => e.a)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-20);
  const values = list.map((e) => e.a);
  const min = Math.min(...values),
    max = Math.max(...values);
  if (list.length < 2) return <p>Log two entries to see a trend.</p>;
  const points = values.map((v, i) => [
    8 + (304 * i) / (values.length - 1),
    92 - (80 * (v - min)) / (max - min || 1),
  ]);
  return (
    <figure>
      <svg viewBox="0 0 320 108" aria-label={unit + " trend"}>
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          points={points.join(" ")}
        />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3" fill="currentColor">
            <title>
              {list[i].date} · {values[i]} {unit}
            </title>
          </circle>
        ))}
      </svg>
      <small>
        {list[0].date} → {list.at(-1)!.date} · {min}–{max} {unit}
      </small>
    </figure>
  );
}
export function HabitList({ ui, full = false }: { ui: UI; full?: boolean }) {
  const { date, data, add, open, update } = ui;
  const habits = useMemo(
    () =>
      data.items
        .filter((e) => e.kind === "habit" && !e.repeat)
        .map((h) => ({ h, ...habitStatus(h, data.items, date) }))
        .filter((row) => full || row.scheduled(date)),
    [data, date, full],
  );
  const scored = habits.filter(
    (r) => r.scheduled(date) && r.value !== undefined,
  );
  const score =
    scored.reduce((s, r) => s + r.h.c * Math.min(1, r.value / r.h.a), 0) /
    scored.reduce((s, r) => s + r.h.c, 0);
  return (
    <>
      <header>
        <h2>{full ? "Habits" : "Today’s focus"}</h2>
        <button
          className="link"
          onClick={() => (full ? open("New habit") : ui.go("Habits"))}
        >
          {full ? "+ New habit" : "Manage"}
        </button>
      </header>
      {data.profile.score && scored.length > 0 && (
        <p>
          {Math.round(score * 100)}/100 · Weighted progress across logged,
          scheduled habits only.
        </p>
      )}
      {full && data.items.some((e) => e.kind === "habit" && e.repeat) && (
        <details>
          <summary>Archived habits</summary>
          {data.items
            .filter((e) => e.kind === "habit" && e.repeat)
            .map((e) => (
              <button
                className="row"
                key={e.id}
                onClick={() => open("Edit habit", e)}
              >
                {e.name} · Edit
              </button>
            ))}
        </details>
      )}
      {!habits.length && (
        <button className="row" onClick={() => open("New habit")}>
          Choose a small daily habit <span>+</span>
        </button>
      )}
      {habits.map(({ h, scheduled, complete, week, streak, value }) => {
        const record = data.items.find(
          (e) => e.kind === "log" && e.date === date && e.tag === h.id,
        );
        return (
          <div key={h.id}>
            <div className="row">
              <button
                className={"check " + (complete(date) ? "done" : "")}
                aria-label={"Toggle " + h.name}
                aria-pressed={complete(date)}
                onClick={() =>
                  record && complete(date)
                    ? update({
                        ...data,
                        items: data.items.filter((e) => e !== record),
                      })
                    : add({ kind: "log", date, tag: h.id, a: h.a })
                }
              >
                {complete(date) && <Check />}
              </button>
              <button className="grow" onClick={() => open("Log habit", h)}>
                {h.name}
                <small>
                  {!scheduled(date) ? "Rest day · " : ""}
                  {h.unit !== "Done"
                    ? (value ?? "–") + " / " + h.a + " " + h.unit + " · "
                    : ""}
                  {streak} in a row · {week}/{h.b} this week
                </small>
              </button>
              {full && (
                <button onClick={() => open("Edit habit", h)}>Edit</button>
              )}
            </div>
            {full && (
              <div className="heat">
                {Array.from({ length: 28 }, (_, i) => {
                  const d = new Date(date + "T12:00:00");
                  d.setDate(d.getDate() + i - 27);
                  const key = day(d);
                  return (
                    <i
                      key={key}
                      title={key}
                      className={
                        complete(key) ? "done" : scheduled(key) ? "planned" : ""
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
