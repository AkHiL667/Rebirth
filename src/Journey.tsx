import { useState } from "react";
import { format } from "date-fns";
import {
  ArrowRight,
  Check,
  Lock,
  Flame,
  Mountain,
  Medal,
  Orbit,
  Sunrise,
  Star,
  Flag,
  Compass,
  Crown,
  Wind,
} from "lucide-react";
import { UI } from "./shared";
import { DAY, day, duration, remaining, recovery, Entry, dates } from "./model";

const milestones = [
  [1, "First light", Sunrise],
  [3, "Finding rhythm", Wind],
  [7, "A full week", Star],
  [20, "Holding steady", Compass],
  [30, "New ground", Flag],
  [60, "Second wind", Flame],
  [90, "Higher ground", Mountain],
  [180, "Long view", Medal],
  [365, "One orbit", Orbit],
  [730, "Two years free", Crown],
] as const;
function Reminders({ ui }: { ui: UI }) {
  const p = ui.data.profile;
  return (
    <div className="notes">
      {[
        [p.reasonTitle || "Why I quit", p.reason],
        [p.messageTitle || "When cravings hit, read this", p.message],
      ].map(
        ([title, body], i) =>
          body && (
            <section key={i}>
              <small>{title}</small>
              <p>{body}</p>
            </section>
          ),
      )}
      {!p.reason && !p.message && (
        <button className="link" onClick={() => ui.go("Profile")}>
          Add a reminder for tough moments <ArrowRight size={16} />
        </button>
      )}
    </div>
  );
}
export function Home({ ui }: { ui: UI }) {
  const { data, now, date, open, money, go } = ui,
    p = data.profile;
  const r = recovery(data, now);
  const [days, ...clock] = duration(r.current);
  const today = data.items.find((e) => e.kind === "checkin" && e.date === date);
  const next = milestones.find(([n]) => n * DAY > r.current);
  return (
    <>
      <div className="intro">
        <small>{format(now, "EEEE, d MMMM")}</small>
        <h1>
          {p.name
            ? "Hey, " + p.name
            : p.quit
              ? "Your journey"
              : "A fresh start"}
        </h1>
      </div>
      <section className="sky">
        <div className="stars" />
        <div className="sun" />
        <div className="ridge" />
        <div className="ridge near" />
        <div className="counter">
          <small>Smoke-free</small>
          <strong>
            {days}
            <em>{days === 1 ? "day" : "days"}</em>
          </strong>
          <div className="clock">
            {clock.map((n, i) => (
              <span key={i}>
                {String(n).padStart(2, "0")}
                <small>{["hr", "min", "sec"][i]}</small>
              </span>
            ))}
          </div>
        </div>
        <div className="stats">
          <div>
            {p.quit && p.rate && p.cost ? money(r.saved) : "—"}
            <small>Est. saved</small>
          </div>
          <div>
            {p.quit && p.rate ? r.avoided : "—"}
            <small>Cigarettes avoided</small>
          </div>
        </div>
      </section>
      {!p.quit ? (
        <button className="primary" onClick={() => open("Start smoke-free")}>
          Start now <ArrowRight />
        </button>
      ) : (
        <>
          <button
            className="primary"
            onClick={() => open("Daily check-in", today)}
          >
            {today ? (
              <>
                <Check />
                Checked in today · Edit
              </>
            ) : (
              "Daily check-in"
            )}
            <ArrowRight size={19} />
          </button>
          <button className="row" onClick={() => go("Achievements")}>
            <Medal />
            <span>
              {next ? next[1] : "Two years earned"}
              <small>
                {next
                  ? remaining(next[0] * DAY - r.current) + " to go"
                  : "Keep going"}
              </small>
            </span>
            <ArrowRight />
          </button>
        </>
      )}
      <Reminders ui={ui} />
    </>
  );
}
export function Achievements({ ui }: { ui: UI }) {
  const { data, now, date } = ui;
  const r = recovery(data, now);
  const streaks = [
    ...r.spans,
    ...data.items
      .filter((e) => e.kind === "attempt")
      .map((e) => ({ start: e.time, length: e.a })),
  ].sort((a, b) => a.start - b.start);
  const next = milestones.find(([n]) => n * DAY > r.best);
  const checkins = data.items.filter((e) => e.kind === "checkin");
  const resisted = data.items
    .filter((e) => e.kind === "urge" && e.repeat)
    .reduce((s, e) => s + (e.c || 1), 0);
  return (
    <>
      <h1>Achievements</h1>
      <section className="progress">
        <small>Personal best</small>
        <h2>{remaining(r.best)}</h2>
        <p>
          {r.daysFree} full days across attempts · {resisted} cravings resisted
        </p>
        <div className="week">
          {dates(date, 7)
            .reverse()
            .map((d) => (
              <div key={d}>
                <small>{format(new Date(d + "T12:00:00"), "EEE")}</small>
                {checkins.some((e) => e.date === d) ? <Check /> : "·"}
              </div>
            ))}
        </div>
        <small>
          {checkins.length} daily check-in{checkins.length === 1 ? "" : "s"}
        </small>
      </section>
      <h2>Milestones</h2>
      {milestones.map(([n, title, Icon]) => {
        const earned = streaks.find((e) => e.length >= n * DAY);
        const active = next?.[0] === n;
        return (
          <div
            key={n}
            className={
              "row badge " + (earned ? "earned" : active ? "next" : "")
            }
          >
            <i>
              <Icon />
            </i>
            <span>
              {title}
              <small>
                {n} {n === 1 ? "day" : "days"}{" "}
                {earned
                  ? "· " + format(earned.start + n * DAY, "d MMM yyyy")
                  : active
                    ? "· " + remaining(n * DAY - r.current) + " left"
                    : ""}
              </small>
              {active && (
                <progress max={n * DAY} value={r.current} aria-label={title} />
              )}
            </span>
            {earned ? <Check /> : active ? <Star /> : <Lock />}
          </div>
        );
      })}
      <details>
        <summary>Attempt history</summary>
        {streaks.reverse().map((s, i) => (
          <p key={i}>
            {format(s.start, "PP p")} · {remaining(s.length)}
          </p>
        ))}
        {data.items
          .filter((e) => e.kind === "lapse")
          .map((e) => (
            <p key={e.id}>
              {e.date} · {e.a} smoked · {e.tag} {e.note}
            </p>
          ))}
      </details>
      <details>
        <summary>Recent check-ins</summary>
        {checkins.slice(0, 30).map((e) => (
          <p key={e.id}>
            {e.date} · {e.name} {e.note}
          </p>
        ))}
      </details>
    </>
  );
}
export function Action({
  title,
  ui,
  selected,
}: {
  title: string;
  ui: UI;
  selected?: Entry;
}) {
  const { data, update, add, date } = ui;
  if (title === "Start smoke-free")
    return (
      <>
        <p>
          Your timer starts the moment you tap Start. You can add your smoking
          history in Profile.
        </p>
        <button
          className="primary"
          onClick={() =>
            update({ ...data, profile: { ...data.profile, quit: Date.now() } })
          }
        >
          Start
        </button>
      </>
    );
  if (title === "Restart streak")
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const f = new FormData(event.currentTarget),
            time = Date.now();
          add({
            kind: "lapse",
            time,
            date: day(time),
            a: Number(f.get("count")),
            tag: String(f.get("trigger")),
            note: String(f.get("note")),
          });
        }}
      >
        <p>
          Restart from now. Your previous streaks, check-ins and achievements
          stay in your history.
        </p>
        <label>
          Cigarettes smoked
          <input
            name="count"
            required
            type="number"
            min="1"
            max="999"
            defaultValue="1"
          />
        </label>
        <label>
          Trigger
          <input list="triggers" name="trigger" maxLength={120} />
        </label>
        <label>
          What happened?
          <textarea name="note" maxLength={500} />
        </label>
        <button className="primary">Log and restart</button>
      </form>
    );
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        add({
          kind: "checkin",
          date,
          time: Date.now(),
          name: String(f.get("mood")),
          note: String(f.get("note")),
        });
      }}
    >
      <label>
        How are you holding up?
        <select required name="mood" defaultValue={selected?.name || ""}>
          <option value="">Choose one</option>
          {[
            "Steady",
            "Feeling strong",
            "Craving a cigarette",
            "Having a rough day",
          ].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <label>
        One thing to remember (optional)
        <textarea name="note" maxLength={500} defaultValue={selected?.note} />
      </label>
      <button className="primary">Save check-in</button>
    </form>
  );
}
export function Profile({ ui }: { ui: UI }) {
  const { data, open, update } = ui,
    p = data.profile;
  const [status, setStatus] = useState("");
  return (
    <>
      <h1>Profile</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const get = (key: string) => String(fields.get(key) || "").trim();
          if (!/^[+0-9 ()-]*$/.test(get("phone"))) {
            setStatus("Check your phone number.");
            return;
          }
          update({
            ...data,
            profile: {
              ...p,
              name: get("name"),
              rate: Number(get("rate")),
              cost: Number(get("cost")),
              currency: get("currency").toUpperCase(),
              reasonTitle: get("reasonTitle"),
              reason: get("reason"),
              messageTitle: get("messageTitle"),
              message: get("message"),
              phone: get("phone"),
              playlist: get("playlist"),
              reminder: get("reminder"),
            },
          });
        }}
      >
        <label>
          Name
          <input name="name" maxLength={60} defaultValue={p.name} />
        </label>
        <div className="pair">
          <label>
            Cigarettes per day
            <input
              name="rate"
              type="number"
              min="0"
              max="999"
              defaultValue={p.rate || ""}
            />
          </label>
          <label>
            Cost per cigarette
            <input
              name="cost"
              type="number"
              step=".01"
              min="0"
              max="1000000"
              defaultValue={p.cost || ""}
            />
          </label>
        </div>
        <label>
          Currency
          <input
            name="currency"
            required
            pattern="[A-Za-z]{3}"
            maxLength={3}
            defaultValue={p.currency}
          />
        </label>
        <h2>Home reminders</h2>
        <label>
          Reason title
          <input
            name="reasonTitle"
            placeholder="Why I quit"
            defaultValue={p.reasonTitle}
            maxLength={70}
          />
        </label>
        <label>
          My reason
          <textarea name="reason" defaultValue={p.reason} maxLength={1500} />
        </label>
        <label>
          Craving title
          <input
            name="messageTitle"
            placeholder="When cravings hit, read this"
            defaultValue={p.messageTitle}
            maxLength={70}
          />
        </label>
        <label>
          Message to myself
          <textarea name="message" defaultValue={p.message} maxLength={1500} />
        </label>
        <details>
          <summary>Support and reminders</summary>
          <label>
            Trusted phone
            <input type="tel" name="phone" defaultValue={p.phone} />
          </label>
          <label>
            Playlist link
            <input
              type="url"
              pattern="https://.*"
              name="playlist"
              defaultValue={p.playlist}
            />
          </label>
          <label>
            Check-in reminder while open
            <input name="reminder" type="time" defaultValue={p.reminder} />
          </label>
          <button
            type="button"
            onClick={async () => {
              try {
                setStatus(
                  "Notifications · " + (await Notification.requestPermission()),
                );
              } catch {
                setStatus("Try notifications from the installed app.");
              }
            }}
          >
            Enable reminders
          </button>
        </details>
        <p role="status">{status}</p>
        <button className="primary">Save profile</button>
      </form>
      {p.quit > 0 && (
        <button className="danger" onClick={() => open("Restart streak")}>
          Restart streak
        </button>
      )}
    </>
  );
}
