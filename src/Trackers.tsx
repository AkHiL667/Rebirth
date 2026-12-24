import { useState, useMemo } from "react";
import { parseISO, format, subMonths } from "date-fns";
import { UI, Chart, Metric, Bar } from "./shared";
import {
  entry,
  dates,
  monthly,
  recovery,
  sum,
  report,
  DAY,
  remaining,
  Entry,
} from "./model";
export function Fitness({ ui }: { ui: UI }) {
  const { data, date, open, add, now } = ui,
    p = data.profile;
  const [end, setEnd] = useState(0);
  const all = data.items.slice().sort((a, b) => b.date.localeCompare(a.date));
  const weights = all.filter((e) => e.kind === "weight");
  const sets = all.filter((e) => e.kind === "set");
  const meals = all.filter((e) => e.kind === "meal");
  const today = meals.filter((e) => e.date === date);
  const workouts = new Set(
    all.filter((e) => ["gym", "set"].includes(e.kind)).map((e) => e.date),
  );
  return (
    <>
      <div className="actions">
        {["Weigh in", "Log set", "Meal"].map((v) => (
          <button key={v} onClick={() => open(v)}>
            + {v}
          </button>
        ))}
      </div>
      <section>
        <header>
          <h2>Body trend</h2>
          <button className="link" onClick={() => open("Your plan")}>
            Targets
          </button>
        </header>
        <div className="metrics">
          <Metric label="Latest kg">
            {weights.find((e) => e.a)?.a || "—"}
          </Metric>
          <Metric label="Target kg">{p.target || "—"}</Metric>
        </div>
        <Chart rows={weights} unit="kg" />
        <p>
          {weights.some((e) => dates(date, 7).includes(e.date))
            ? "Weighed in this week"
            : "Weekly weigh-in due"}{" "}
          {p.height ? " · " + p.height + " cm" : ""}
        </p>
        <details>
          <summary>Measurements and photos</summary>
          {weights.map((e) => (
            <div key={e.id}>
              <button className="row" onClick={() => open("Weigh in", e)}>
                {e.date} · {e.a} kg {e.name} {e.note}
              </button>
              {e.photo && <img src={e.photo} alt="Progress" />}
            </div>
          ))}
        </details>
      </section>
      <section>
        <header>
          <h2>Training</h2>
          <button className="link" onClick={() => open("Workout split")}>
            + Split
          </button>
        </header>
        <small>Last 28 days · {workouts.size} total training days</small>
        <div className="heat">
          {dates(date, 28)
            .reverse()
            .map((d) => (
              <i
                title={d}
                key={d}
                className={workouts.has(d) ? "done" : "planned"}
              />
            ))}
        </div>
        {all
          .filter((e) => e.kind === "split")
          .map((e) => (
            <div key={e.id}>
              <button className="row" onClick={() => open("Workout split", e)}>
                {e.name}
                <small>Edit</small>
              </button>
              {e.tag.split(",").map((name, i) => (
                <button
                  key={i}
                  onClick={() =>
                    open("Log set", {
                      ...e,
                      date,
                      name: name.trim(),
                      a: 0,
                      b: 0,
                    })
                  }
                >
                  {name} +
                </button>
              ))}
            </div>
          ))}
        <div className="actions">
          {[60, 90, 120].map((s) => (
            <button key={s} onClick={() => setEnd(Date.now() + s * 1000)}>
              Rest {s}s
            </button>
          ))}
        </div>
        {end > 0 && (
          <button onClick={() => setEnd(0)}>
            {end > now ? remaining(end - now) + " · Stop" : "Rest complete"}
          </button>
        )}
        {[...new Set(sets.map((e) => e.name))].map((name) => {
          const list = sets.filter((e) => e.name === name);
          return (
            <details key={name}>
              <summary>
                {name} · Best {Math.max(...list.map((e) => e.a))} kg
              </summary>
              {list.map((e) => (
                <button
                  className="row"
                  key={e.id}
                  onClick={() => open("Log set", { ...e, date })}
                >
                  {e.date} · {e.a} kg × {e.b}
                  <small>Repeat</small>
                </button>
              ))}
            </details>
          );
        })}
      </section>
      <section>
        <h2>Nutrition today</h2>
        <div className="metrics">
          <Metric label="Calories">
            {sum(today)} / {p.calories || "—"}
          </Metric>
          <Metric label="Protein g">
            {Number(today.reduce((s, e) => s + e.b, 0).toFixed(1))} /{" "}
            {p.protein || "—"}
          </Metric>
        </div>
        {today.map((e) => (
          <p key={e.id}>
            {e.name} · {e.a} kcal · {e.b} g
          </p>
        ))}
        <details>
          <summary>Quick add from saved meals</summary>
          {meals
            .filter((e, i) => meals.findIndex((m) => m.name === e.name) === i)
            .map((e) => (
              <button
                className="row"
                key={e.id}
                onClick={() =>
                  add({ kind: "meal", name: e.name, a: e.a, b: e.b, date })
                }
              >
                {e.name} · {e.a} kcal +
              </button>
            ))}
        </details>
      </section>
    </>
  );
}
export function Finance({ ui }: { ui: UI }) {
  const { data, date, open, money, now, update } = ui;
  const [month, setMonth] = useState(date.slice(0, 7));
  const list = monthly(data.items, month, date).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const spent = list.filter((e) => e.kind === "expense");
  const prior = monthly(
    data.items,
    format(subMonths(parseISO(month + "-01"), 1), "yyyy-MM"),
    date,
  ).filter((e) => e.kind === "expense");
  const budget = data.items.find(
    (e) => e.kind === "budget" && e.date.startsWith(month),
  );
  const deposits = data.items.filter((e) => e.kind === "deposit");
  const estimate = recovery(data, now).saved;
  return (
    <>
      <header>
        <input
          aria-label="Month"
          type="month"
          value={month}
          max={date.slice(0, 7)}
          onChange={(e) => {
            if (/^\d{4}-\d\d$/.test(e.target.value)) setMonth(e.target.value);
          }}
        />
        <button className="primary" onClick={() => open("Transaction")}>
          + Transaction
        </button>
      </header>
      <section>
        <div className="metrics">
          <Metric label="Spent">{money(sum(spent))}</Metric>
          <Metric label="Income">
            {money(sum(list.filter((e) => e.kind === "income")))}
          </Metric>
        </div>
        <p>
          Today ·{" "}
          {money(
            sum(
              monthly(data.items, date.slice(0, 7), date).filter(
                (e) =>
                  e.kind === "expense" &&
                  e.date === date &&
                  !e.fields.monthOnly,
              ),
            ),
          )}{" "}
          {prior.length ? " · Previous month " + money(sum(prior)) : ""}
        </p>
        <button
          className="row"
          onClick={() =>
            open(
              "Budget",
              budget ?? entry({ kind: "budget", date: month + "-01" }),
            )
          }
        >
          {budget ? "Budget · " + money(budget.a) : "Set monthly budget"}{" "}
          <span>→</span>
        </button>
        {budget && <Bar value={sum(spent)} max={budget.a} />}
        {[...new Set(spent.map((e) => e.name))].map((name) => {
          const amount = sum(spent.filter((e) => e.name === name));
          return (
            <div key={name}>
              <header>
                {name}
                <small>{money(amount)}</small>
              </header>
              <Bar value={amount} max={sum(spent)} />
            </div>
          );
        })}
      </section>
      <section>
        <header>
          <h2>Freedom Fund</h2>
          <button className="link" onClick={() => open("Savings goal")}>
            + Goal
          </button>
        </header>
        <div className="metrics">
          <Metric label="Potential savings">{money(estimate)}</Metric>
          <Metric label="Actual deposits">{money(sum(deposits))}</Metric>
        </div>
        {data.items
          .filter((e) => e.kind === "goal")
          .map((e) => {
            const actual = sum(deposits.filter((d) => d.tag === e.id));
            return (
              <div key={e.id}>
                <button className="row" onClick={() => open("Savings goal", e)}>
                  {e.name}
                  <small>
                    {money(actual)} / {money(e.a)}
                  </small>
                </button>
                <Bar value={actual} max={e.a} />
                <small>
                  Smoking savings alone could cover{" "}
                  {Math.floor((estimate / e.a) * 100)}%.
                </small>
              </div>
            );
          })}
      </section>
      <section>
        <h2>Transactions</h2>
        {!list.length && <p>Add your first transaction for this month.</p>}
        {data.items
          .filter((e) => e.kind === "note" && e.date.startsWith(month))
          .map((e) => (
            <p key={e.id}>{e.note}</p>
          ))}
        {list.map((e) => (
          <div key={e.id}>
            <div className="row">
              <span>
                {e.name}
                <small>
                  {e.fields.monthOnly ? month : e.date} · {e.kind}{" "}
                  {e.repeat ? "· monthly" : ""} {e.note}
                </small>
              </span>
              {money(e.a)}
            </div>
            {e.repeat && !e.fields.stop && (
              <button
                onClick={() =>
                  update({
                    ...data,
                    items: data.items.map((v) =>
                      v.id === e.id
                        ? {
                            ...v,
                            fields: {
                              stop: format(
                                subMonths(parseISO(month + "-01"), -1),
                                "yyyy-MM",
                              ),
                            },
                          }
                        : v,
                    ),
                  })
                }
              >
                Stop after this month
              </button>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
export function Journal({ ui }: { ui: UI }) {
  const { data, date, open } = ui;
  const [q, search] = useState(""),
    [filter, set] = useState("");
  const rows = data.items
    .filter((e) => ["journal", "letter"].includes(e.kind))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="actions">
        <button onClick={() => open("Daily check-in")}>Daily check-in</button>
        <button onClick={() => open("Letter")}>Future letter</button>
      </div>
      <section>
        <h2>Mood</h2>
        <Chart rows={rows.filter((e) => e.kind === "journal")} unit="mood" />
      </section>
      <div className="pair">
        <input
          placeholder="Search journal"
          aria-label="Search journal"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <input
          aria-label="Filter date"
          type="date"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {rows
        .filter(
          (e) =>
            (!filter || filter === e.date) &&
            (!q ||
              (e.date <= date &&
                [e.name, e.note, ...Object.values(e.fields)]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()))),
        )
        .map((e) => (
          <section key={e.id}>
            {e.date > date ? (
              "Letter unlocks " + e.date
            ) : (
              <>
                <small>{e.date}</small>
                <h2>{e.name || "Mood · " + (e.a || "—") + "/5"}</h2>
                <p>{e.note}</p>
                {Object.entries(e.fields).map(
                  ([k, v]) =>
                    v && (
                      <p key={k}>
                        {k} · {v}
                      </p>
                    ),
                )}
                {e.kind === "journal" && (
                  <button onClick={() => open("Daily check-in", e)}>
                    Edit
                  </button>
                )}
              </>
            )}
          </section>
        ))}
    </>
  );
}
export function Insights({ ui }: { ui: UI }) {
  const [days, set] = useState(7),
    [review, show] = useState("");
  const { data, date, money } = ui;
  const { stats, lines } = useMemo(
    () => report(data, date, days),
    [data, date, days],
  );
  const previous = useMemo(
    () => report(data, dates(date, days + 1).at(-1)!, days).stats,
    [data, date, days],
  );
  async function coach() {
    show("Preparing review…");
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stats),
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 503) {
        show(
          "Set GROQ_API_KEY and GROQ_MODEL on the server to enable reviews.",
        );
        return;
      }
      if (!res.ok) throw Error();
      show((await res.json()).review);
    } catch {
      show("Online review unavailable. Your local report is above.");
    }
  }
  return (
    <>
      <div className="actions">
        {[7, 30].map((n) => (
          <button
            key={n}
            aria-pressed={days === n}
            onClick={() => {
              set(n);
              show("");
            }}
          >
            {n === 7 ? "Weekly · 7 days" : "Monthly · 30 days"}
          </button>
        ))}
      </div>
      <section>
        <h2>Through {date}</h2>
        <div className="metrics">
          <Metric label="Resisted">
            {stats.resisted} / {stats.cravings}
          </Metric>
          <Metric label="Workout days">{stats.workoutDays}</Metric>
          <Metric label="Check-ins">{stats.checkins}</Metric>
          <Metric label="Dated spending">{money(stats.spending)}</Metric>
        </div>
        <p>
          Previous {days} days · {money(previous.spending)} logged ·{" "}
          {previous.workoutDays} training days · {previous.resisted} cravings
          resisted
        </p>
        {lines.map((v) => (
          <p key={v}>{v}</p>
        ))}
        {!lines.length && (
          <p>
            Record two weigh-ins or repeat a trigger or strategy to reveal
            patterns.
          </p>
        )}
        <details>
          <summary>Optional Groq review</summary>
          <p>
            Share only the six numeric totals above, including period length,
            for one practical suggestion.
          </p>
          <button onClick={coach}>Send totals for review</button>
          <p>{review}</p>
        </details>
      </section>
    </>
  );
}
export function Timeline({ ui }: { ui: UI }) {
  const { data, date, now, open, money } = ui;
  const r = recovery(data, now);
  const rows: { date: string; title: string; photo?: string }[] = [];
  for (const n of r.milestones) {
    const span = r.spans.find((s) => s.length >= n * DAY);
    if (span)
      rows.push({
        date: format(span.start + n * DAY, "yyyy-MM-dd"),
        title: n + " days smoke-free",
      });
  }
  const records = new Map<string, number>();
  const training = new Set<string>();
  const completions = new Map<string, number>();
  let resisted = 0;
  for (const e of data.items
    .slice()
    .reverse()
    .sort((a, b) => a.date.localeCompare(b.date))) {
    let title = "";
    if (e.kind === "memory") title = e.name + " · " + e.note;
    if (e.kind === "attempt") title = "Earlier attempt · " + remaining(e.a);
    if (e.kind === "lapse") title = "Recommitted";
    if (e.kind === "urge" && e.repeat) {
      resisted += e.c || 1;
      title =
        resisted % 10 === 0
          ? resisted + " cravings resisted"
          : "Craving resisted";
    }
    if (e.kind === "set" || e.kind === "gym") {
      if (!training.has(e.date)) {
        training.add(e.date);
        if ([1, 7, 30, 60, 100].includes(training.size))
          rows.push({ date: e.date, title: training.size + " training days" });
      }
    }
    if (e.kind === "log") {
      const h = data.items.find((h) => h.id === e.tag && h.kind === "habit");
      if (h && e.a >= h.a) {
        const hits = (completions.get(h.id) || 0) + 1;
        completions.set(h.id, hits);
        if ([7, 30, 90, 180, 365].includes(hits))
          title = h.name + " · " + hits + " completions";
      }
    }
    if (e.kind === "set" && e.a > (records.get(e.name) ?? -1)) {
      title = e.name + " record · " + e.a + " kg";
      records.set(e.name, e.a);
    }
    if (e.kind === "weight" && e.a)
      title =
        e.a + " kg" + (e.a === data.profile.target ? " · Target reached" : "");
    if (title) rows.push({ title, date: e.date, photo: e.photo });
  }
  return (
    <>
      <button className="primary" onClick={() => open("Memory")}>
        + Personal milestone
      </button>
      <section>
        <h2>Journey so far</h2>
        <p>
          {money(r.saved)} estimated savings ·{" "}
          {
            new Set(
              data.items.filter((e) => e.kind === "set").map((e) => e.date),
            ).size
          }{" "}
          training days ·{" "}
          {
            new Set(
              data.items
                .filter((e) => e.kind === "log" && e.a)
                .map((e) => e.date),
            ).size
          }{" "}
          active habit days
        </p>
        {rows
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((e, i) => (
            <div className="event" key={i}>
              <small>{e.date}</small>
              {e.title}
              {e.photo && <img alt="Memory" src={e.photo} />}
            </div>
          ))}
      </section>
    </>
  );
}
