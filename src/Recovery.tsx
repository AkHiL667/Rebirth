import { useState, useMemo } from "react";
import { format, parseISO, getDaysInMonth } from "date-fns";
import { Wind, ArrowUpRight, Flag, Wallet, CigaretteOff } from "lucide-react";
import { UI, Metric, Bar, HabitList } from "./shared";
import {
  DAY,
  day,
  entry,
  dates,
  duration,
  remaining,
  recovery,
  report,
} from "./model";
export function Journey({ ui, full = false }: { ui: UI; full?: boolean }) {
  const { data, date, now, open, money, go } = ui,
    p = data.profile;
  const [month, setMonth] = useState(date.slice(0, 7));
  const r = recovery(data, now);
  const hour = new Date(now).getHours();
  const checked = data.items.some(
    (e) => e.kind === "journal" && e.date === date,
  );
  const insight = useMemo(() => report(data, date, 7).lines[0], [data, date]);
  const week = dates(date, 7);
  const hidden = (s: string) => p.hidden.includes(s);
  const check = !hidden("Journal") && (
    <button className="row" onClick={() => open("Daily check-in")}>
      <span>
        {checked
          ? "Review today’s check-in"
          : hour >= 18
            ? "Reflect on today"
            : "How are you feeling?"}
        <small>{checked ? "Saved today" : "Daily check-in"}</small>
      </span>
      <ArrowUpRight />
    </button>
  );
  return (
    <>
      {!full && (
        <div className="intro">
          <small>{format(now, "EEEE, d MMMM")}</small>
          <h1>
            Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}
            {p.name ? ", " + p.name : ""}
          </h1>
        </div>
      )}
      <section className="hero">
        <header>
          <span className="eyebrow">
            <Wind /> Smoke-free
          </span>
          <button
            className="link"
            onClick={() => (full ? open("Your plan") : go("Recovery"))}
          >
            {full ? "Edit plan" : "Journey"} <ArrowUpRight size={16} />
          </button>
        </header>
        {p.quit ? (
          <>
            <div className="timer">
              {duration(r.current).map((n, i) => (
                <div key={i}>
                  {String(n).padStart(2, "0")}
                  <small>{["Days", "Hours", "Minutes", "Seconds"][i]}</small>
                </div>
              ))}
            </div>
            {r.next ? (
              <>
                <header>
                  <span>
                    <Flag size={15} /> {r.next}-day goal
                  </span>
                  <small>{remaining(r.next * DAY - r.current)} left</small>
                </header>
                <Bar value={r.current} max={r.next * DAY} />
              </>
            ) : (
              <button onClick={() => open("Milestone")}>
                Choose your next milestone
              </button>
            )}
          </>
        ) : (
          <>
            <h2>Start your smoke-free journey</h2>
            <p>One day. One choice. One victory at a time.</p>
            <button className="primary" onClick={() => open("Your plan")}>
              Set up my plan
            </button>
          </>
        )}
        <div className="metrics">
          <Metric label="Estimated savings">
            <Wallet />
            {p.rate && p.cost ? money(r.saved) : "—"}
          </Metric>
          <Metric label="Cigarettes avoided">
            <CigaretteOff />
            {p.rate ? r.avoided : "—"}
          </Metric>
        </div>
        {p.quit && (!p.rate || !p.cost) && (
          <button className="link" onClick={() => open("Your plan")}>
            Set smoking history for estimates
          </button>
        )}
      </section>
      {!full ? (
        <div className="columns">
          <section>
            {hour >= 18 && check}
            {!hidden("Habits") && <HabitList ui={ui} />}
            {hour < 18 && check}
            {!hidden("Fitness") &&
              data.items
                .filter(
                  (e) =>
                    e.kind === "split" &&
                    e.days.includes(new Date(now).getDay()),
                )
                .map((e) => (
                  <button
                    className="row"
                    key={e.id}
                    onClick={() => go("Fitness")}
                  >
                    {e.name}
                    <small>Workout today</small>
                  </button>
                ))}
          </section>
          <section>
            <h2>This week</h2>
            <p>
              {insight || "Log cravings and weigh-ins to see your patterns."}
            </p>
            {data.items
              .filter(
                (e) =>
                  week.includes(e.date) &&
                  ["journal", "set", "weight", "memory", "urge"].includes(
                    e.kind,
                  ),
              )
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 3)
              .map((e) => (
                <div className="row" key={e.id}>
                  {e.kind === "urge" ? "Craving logged" : e.name || e.kind}
                  <small>{e.date}</small>
                </div>
              ))}
            <button className="link" onClick={() => go("Insights")}>
              View report →
            </button>
          </section>
        </div>
      ) : (
        <>
          <div className="actions">
            <button onClick={() => open(p.quit ? "Log a lapse" : "Your plan")}>
              Log a lapse
            </button>
            <button onClick={() => open("Milestone")}>+ Milestone</button>
          </div>
          <section>
            <h2>Across attempts</h2>
            <p>
              {r.lapses
                .filter((e) => week.includes(e.date))
                .reduce((s, e) => s + e.a, 0)}{" "}
              cigarettes logged in the last 7 days
            </p>
            <div className="metrics">
              <Metric label="Best streak">{remaining(r.best)}</Metric>
              <Metric label="Smoke-free days">{r.daysFree} days</Metric>
            </div>
            <p>
              {r.spans.length +
                data.items.filter((e) => e.kind === "attempt").length}{" "}
              attempts · {r.lapses.reduce((s, e) => s + e.a, 0)} cigarettes
              since your quit date
            </p>
            <small>
              Smoke-free days count complete 24-hour blocks in each streak.
              Estimates use elapsed time at your previous daily rate, less
              logged cigarettes. A lapse starts a new streak immediately.
            </small>
            <details>
              <summary>Craving history</summary>
              {data.items
                .filter((e) => e.kind === "urge")
                .map((e) => (
                  <p key={e.id}>
                    {e.date} · {e.name} {e.tag} {e.a ? e.a + " → " + e.b : ""} ·{" "}
                    {e.repeat ? "Passed" : "Still present"} {e.note}
                  </p>
                ))}
            </details>
            <details>
              <summary>Attempt history</summary>
              {r.spans.map((e, i) => (
                <p key={i}>
                  {format(e.start, "PP p")} · {remaining(e.length)}
                </p>
              ))}
              {data.items
                .filter((e) => ["attempt", "lapse"].includes(e.kind))
                .map((e) => (
                  <p key={e.id}>
                    {e.date} ·{" "}
                    {e.kind === "attempt" ? remaining(e.a) : e.a + " smoked"}{" "}
                    {e.tag} {e.name} {e.note}
                  </p>
                ))}
            </details>
          </section>
          <section>
            <header>
              <h2>Recovery calendar</h2>
              <input
                aria-label="Calendar month"
                type="month"
                value={month}
                onChange={(e) => {
                  if (/^\d{4}-\d\d$/.test(e.target.value))
                    setMonth(e.target.value);
                }}
              />
            </header>
            <div className="calendar">
              {"SMTWTFS".split("").map((c, i) => (
                <small key={i}>{c}</small>
              ))}
              {Array.from(
                { length: getDaysInMonth(parseISO(month + "-01")) },
                (_, i) => {
                  const d = month + "-" + String(i + 1).padStart(2, "0");
                  const lapse = data.items.some(
                    (e) => e.kind === "lapse" && e.date === d,
                  );
                  return (
                    <span
                      key={d}
                      style={{
                        gridColumnStart: i
                          ? undefined
                          : parseISO(d).getDay() + 1,
                      }}
                      className={
                        lapse
                          ? "bad"
                          : p.quit && d >= day(p.quit) && d <= date
                            ? "done"
                            : ""
                      }
                    >
                      {i + 1}
                      {lapse ? "•" : ""}
                    </span>
                  );
                },
              )}
            </div>
            <small>
              Mint · no lapse logged since quitting. Dot · smoking logged.
            </small>
          </section>
          <section>
            <h2>Milestones</h2>
            {r.milestones.map((n) => {
              const reward = data.items.find(
                (e) => e.kind === "reward" && e.a === n,
              );
              return (
                <button
                  className="row"
                  key={n}
                  onClick={() =>
                    open(
                      "Milestone",
                      reward ?? entry({ kind: "reward", date, a: n }),
                    )
                  }
                >
                  {n} days <small>{reward?.name}</small>
                  <span>
                    {r.best >= n * DAY
                      ? "✓ Earned"
                      : remaining(n * DAY - r.current)}
                  </span>
                </button>
              );
            })}
            <details>
              <summary>Health recovery timeline</summary>
              <p>
                Approximate population averages. Individual recovery varies.
              </p>
              <p>
                Within minutes, heart rate starts falling. Over the first 1–12
                months, coughing and breathlessness often ease. Heart attack
                risk falls sharply over 1–2 years.
              </p>
              <a
                href="https://www.cdc.gov/tobacco/about/benefits-of-quitting.html"
                target="_blank"
                rel="noreferrer"
              >
                CDC · Benefits of quitting
              </a>
            </details>
          </section>
        </>
      )}
    </>
  );
}
export const triggers = [
  "Stress",
  "Boredom",
  "Loneliness",
  "After meals",
  "Friends smoking",
  "Work pressure",
  "Emotional memories",
  "Tea or coffee",
];
export function Support({ ui }: { ui: UI }) {
  const [start] = useState(Date.now);
  const [before, setBefore] = useState(5),
    [after, setAfter] = useState(5);
  const [end, setEnd] = useState(0),
    [count, setCount] = useState(0),
    [strategy, setStrategy] = useState("Breathing");
  const { data, now, money, add } = ui,
    p = data.profile,
    r = recovery(data, now);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        add({
          kind: "urge",
          date: day(start),
          time: start,
          name: strategy,
          tag: String(fields.get("trigger")),
          a: Number(fields.get("before")),
          b: Number(fields.get("after")),
          repeat: fields.get("outcome") === "yes",
        });
      }}
    >
      <div className="breath">
        {Math.max(0, now - start) % 10000 < 4000 ? "Breathe in" : "Breathe out"}
      </div>
      <div className="actions">
        {[2, 5, 10].map((m) => (
          <button
            type="button"
            key={m}
            onClick={() => setEnd(Date.now() + 60000 * m)}
          >
            {m} min
          </button>
        ))}
      </div>
      {end > 0 && (
        <p role="status">
          {end > now ? remaining(end - now) : "Time’s up. How do you feel?"}
        </p>
      )}
      <label>
        Intensity before · {before}/10
        <input
          onChange={(e) => setBefore(Number(e.target.value))}
          name="before"
          type="range"
          min="1"
          max="10"
          defaultValue="5"
        />
      </label>
      <p>{p.reason}</p>
      <blockquote>{p.message}</blockquote>
      <small>
        {remaining(r.current)} smoke-free · {money(r.saved)} estimated savings
      </small>
      <div className="actions">
        {p.playlist && (
          <a
            href={p.playlist}
            target="_blank"
            rel="noreferrer"
            onClick={() => setStrategy("Music")}
          >
            Play music
          </a>
        )}
        {p.phone && (
          <a href={"tel:" + p.phone} onClick={() => setStrategy("Call")}>
            Call someone
          </a>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setCount((count + 1) % 6);
          setStrategy("Grounding");
        }}
      >
        {count === 5
          ? "Five found · repeat"
          : "Find something " +
            ["blue", "soft", "round", "green", "bright"][count] +
            " · " +
            count +
            "/5"}
      </button>
      <label>
        What helped?
        <select value={strategy} onChange={(e) => setStrategy(e.target.value)}>
          {[
            "Breathing",
            "Grounding",
            "Walking",
            "Water",
            "Music",
            "Call",
            "Other",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        Trigger
        <input
          name="trigger"
          list="triggers"
          placeholder="Choose or describe"
        />
      </label>
      <label>
        Intensity after · {after}/10
        <input
          onChange={(e) => setAfter(Number(e.target.value))}
          name="after"
          type="range"
          min="1"
          max="10"
          defaultValue="5"
        />
      </label>
      <label>
        Did it pass?
        <select required name="outcome" defaultValue="">
          <option value="">Choose outcome</option>
          <option value="yes">Yes</option>
          <option value="no">Still here</option>
        </select>
      </label>
      <button className="primary">Save session</button>
    </form>
  );
}
