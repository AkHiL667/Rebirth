import { useState, useEffect, useRef } from "react";
import {
  House,
  Wind,
  Dumbbell,
  Wallet,
  Ellipsis,
  Plus,
  Feather,
  ChevronRight,
  Settings,
  Activity,
  BookOpen,
  CalendarCheck,
  History,
  LifeBuoy,
} from "lucide-react";
import { blank, day, entry, schema, Data, Entry } from "./model";
import { openStore, save, legacyRecords, migrate } from "./storage";
import { UI, Sheet, HabitList } from "./shared";
import { Editor } from "./Editor";
import { Journey, Support, triggers } from "./Recovery";
import { Fitness, Finance, Journal, Timeline, Insights } from "./Trackers";
import { flushUpload, pendingUpload } from "./cloud";
import Backup from "./Backup";
const nav = {
  Today: House,
  Recovery: Wind,
  Fitness: Dumbbell,
  Finance: Wallet,
  More: Ellipsis,
};
const more = {
  Habits: CalendarCheck,
  Journal: BookOpen,
  Insights: Activity,
  Timeline: History,
  Settings,
};
const paths: Record<string, string> = {
  gym: "Fitness",
  expenses: "Finance",
  profile: "Settings",
  score: "Habits",
  goals: "Habits",
  achievements: "Timeline",
};
const initial = () =>
  location.hash.slice(1) || paths[location.pathname.slice(1)] || "Today";
export default function App() {
  const [data, setData] = useState<Data>(),
    [page, setPage] = useState(initial),
    [now, tick] = useState(Date.now);
  const [sheet, modal] = useState(""),
    [selected, select] = useState<Entry>(),
    [warning, warn] = useState("");
  const [undo, previous] = useState<Data>(),
    [online, connect] = useState(navigator.onLine),
    [filter, setFilter] = useState("");
  const queue = useRef(Promise.resolve());
  const date = day(now);
  const open = (title: string, e?: Entry) => {
    select(e);
    modal(title);
  };
  const go = (name: string) => {
    modal("");
    location.hash = name;
    setPage(name);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    let active = true;
    async function start() {
      let next: Data;
      try {
        next = await openStore();
      } catch {
        try {
          next = migrate(legacyRecords());
        } catch {
          next = blank();
        }
        warn(
          "Local records could not be opened. Export this session before leaving. Original storage is preserved.",
        );
      }
      if (!active) return;
      setData(next);
      const action = new URLSearchParams(location.search).get("action");
      if (action === "sos" || action === "checkin") {
        modal(action === "sos" ? "Craving support" : "Daily check-in");
        history.replaceState(null, "", location.pathname + location.hash);
      }
      if (location.hash.includes("access_token="))
        import("./lib/supabase").catch(() =>
          warn("Unable to complete sign-in."),
        );
    }
    start();
    const refresh = () => {
      tick(Date.now());
      connect(navigator.onLine);
    };
    const route = () => {
      setPage(initial());
      modal("");
      window.scrollTo(0, 0);
    };
    const unavailable = () =>
      warn("Offline launch unavailable in this browser.");
    const interval = setInterval(refresh, 1000);
    window.addEventListener("hashchange", route);
    window.addEventListener("offline-unavailable", unavailable);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("offline-unavailable", unavailable);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (undo) {
      const timer = setTimeout(() => previous(undefined), 7500);
      return () => clearTimeout(timer);
    }
  }, [undo]);
  useEffect(() => {
    if (data && online && pendingUpload()) {
      const timer = setTimeout(
        () =>
          flushUpload(data).catch(() =>
            warn(
              "Backup pending. Check sign-in and cloud revision in Settings.",
            ),
          ),
        1500,
      );
      return () => clearTimeout(timer);
    }
  }, [online, data]);
  const lastReminder = useRef("");
  const time = new Date(now).toTimeString().slice(0, 5);
  useEffect(() => {
    if (
      !data?.profile.reminder ||
      time !== data.profile.reminder ||
      lastReminder.current === date ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted" ||
      data.items.some((e) => e.kind === "journal" && e.date === date)
    )
      return;
    lastReminder.current = date;
    navigator.serviceWorker?.ready
      .then((reg) =>
        reg.showNotification("Rebirth", {
          body: "Time for your check-in",
          tag: "daily",
        }),
      )
      .catch(() => warn("Reminder unavailable."));
  }, [time, date, data]);
  if (!data) return <main className="skeleton">Opening Rebirth…</main>;
  const p = data.profile;
  const update = (next: Data, restore = false) => {
    const valid = schema.parse(next);
    setData(valid);
    previous(data);
    modal("");
    if (p.haptic) navigator.vibrate?.(12);
    queue.current = queue.current
      .then(() => save(valid, restore))
      .catch(() =>
        warn(
          "Changes are in memory only. Export your data before reloading. Check storage or other open tabs.",
        ),
      );
  };
  const ui: UI = {
    data,
    now,
    date,
    money: (value) =>
      new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: p.currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value),
    open,
    update,
    go,
    add: (draft) => {
      const item = entry(draft);
      update({
        ...data,
        items: [
          item,
          ...data.items.filter(
            (e) =>
              e.id !== item.id &&
              !(
                e.kind === item.kind &&
                e.date === item.date &&
                ((item.kind === "log" && e.tag === item.tag) ||
                  ["journal", "weight"].includes(item.kind))
              ),
          ),
        ],
      });
    },
  };
  const visible = (key: string) => !p.hidden.includes(key);
  const view =
    visible(page) && Object.keys({ ...nav, ...more }).includes(page)
      ? page
      : "Today";
  const quick = [
    "Craving support",
    ...(visible("Finance") ? ["Transaction"] : []),
    ...(visible("Fitness") ? ["Weigh in", "Log set", "Meal"] : []),
    ...(visible("Habits") ? ["Habits"] : []),
    ...(visible("Journal") ? ["Daily check-in"] : []),
  ];
  return (
    <>
      <main>
        <header className="mast">
          <button className="brand" onClick={() => go("Today")}>
            <Feather /> REBIRTH
          </button>
          <div>
            <button className="sos" onClick={() => open("Craving support")}>
              <LifeBuoy size={18} /> SOS
            </button>
            <button
              aria-label="Quick add"
              className="plus"
              onClick={() => open("Quick add")}
            >
              <Plus />
            </button>
          </div>
        </header>
        {!online && <small>Offline · working on device</small>}
        {warning && <p role="alert">{warning}</p>}
        {view !== "Today" && <h1>{view}</h1>}
        {view === "Today" && <Journey ui={ui} />}
        {view === "Recovery" && <Journey ui={ui} full />}
        {view === "Fitness" && <Fitness ui={ui} />}
        {view === "Finance" && <Finance ui={ui} />}
        {view === "More" && (
          <section>
            {Object.entries(more)
              .filter(([name]) => visible(name))
              .map(([name, Icon]) => (
                <button className="row" key={name} onClick={() => go(name)}>
                  <Icon />
                  <span className="grow">{name}</span>
                  <ChevronRight />
                </button>
              ))}
          </section>
        )}
        {view === "Journal" && <Journal ui={ui} />}
        {view === "Habits" && (
          <section>
            <input
              type="date"
              aria-label="Habit date"
              value={filter || date}
              max={date}
              onChange={(e) => setFilter(e.target.value)}
            />
            <HabitList ui={{ ...ui, date: filter || date }} full />
          </section>
        )}
        {view === "Insights" && <Insights ui={ui} />}
        {view === "Timeline" && <Timeline ui={ui} />}
        {view === "Settings" && (
          <>
            <section>
              <button className="row" onClick={() => open("Your plan")}>
                Your plan and preferences
                <ChevronRight />
              </button>
              <p>{p.focus}</p>
              <p>
                On iPhone, open Share → Add to Home Screen for quick access.
              </p>
              <button
                onClick={async () => {
                  try {
                    await navigator.storage.persist();
                    warn(
                      (await navigator.storage.persisted())
                        ? "Persistent storage enabled."
                        : "Browser manages storage.",
                    );
                  } catch {
                    warn("Browser manages storage.");
                  }
                }}
              >
                Request persistent storage
              </button>
              <button
                onClick={async () => {
                  try {
                    if (typeof Notification === "undefined") throw Error();
                    warn(
                      "Reminders · " + (await Notification.requestPermission()),
                    );
                  } catch {
                    warn("Reminders unavailable. Try the Home Screen app.");
                  }
                }}
              >
                Enable reminders
              </button>
            </section>
            <Backup data={data} restore={(next) => update(next, true)} />
          </>
        )}
      </main>
      <nav>
        {Object.entries(nav)
          .filter(([key]) => visible(key))
          .map(([key, Icon]) => (
            <button
              key={key}
              aria-current={
                key === view || (key === "More" && view in more)
                  ? "page"
                  : undefined
              }
              onClick={() => go(key)}
            >
              <Icon />
              {key}
            </button>
          ))}
      </nav>
      {undo && !sheet && (
        <aside role="status">
          Updated
          <button
            onClick={() => {
              update(undo);
              previous(undefined);
            }}
          >
            Undo
          </button>
        </aside>
      )}
      {sheet && (
        <Sheet title={sheet} key={sheet} close={() => modal("")}>
          <datalist id="triggers">
            {triggers.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </datalist>
          {sheet === "Quick add" ? (
            quick.map((name) => (
              <button
                className="row"
                key={name}
                onClick={() =>
                  name === "Habits" ? open("Complete habit") : open(name)
                }
              >
                {name}
                <ChevronRight />
              </button>
            ))
          ) : sheet === "Complete habit" ? (
            <HabitList ui={ui} />
          ) : sheet === "Craving support" ? (
            <Support ui={ui} />
          ) : (
            <Editor
              ui={
                sheet === "Log habit" && view === "Habits" && filter
                  ? { ...ui, date: filter }
                  : ui
              }
              title={sheet}
              selected={selected}
            />
          )}
        </Sheet>
      )}
    </>
  );
}
