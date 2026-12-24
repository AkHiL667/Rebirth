import { useState, useEffect, useRef } from "react";
import {
  House,
  Award,
  MessagesSquare,
  UserRound,
  Sunrise,
  Wind,
} from "lucide-react";
import { Home, Achievements, Profile, Action } from "./Journey";
import Coach from "./Coach";
import { blank, day, entry, schema, Data, Entry } from "./model";
import { openStore, save, legacyRecords, migrate } from "./storage";
import { UI, Sheet } from "./shared";

import { Support, triggers } from "./Recovery";

import { flushUpload, pendingUpload } from "./cloud";
import Backup from "./Backup";

const nav = {
  Home: House,
  Achievements: Award,
  Coach: MessagesSquare,
  Profile: UserRound,
};
function initial() {
  const page = location.hash.slice(1) || location.pathname.slice(1);
  if (page === "Settings") return "Profile";
  return (
    Object.keys(nav).find((n) => n.toLowerCase() === page.toLowerCase()) ||
    "Home"
  );
}
export default function App() {
  const [data, setData] = useState<Data>(),
    [page, setPage] = useState(initial),
    [now, tick] = useState(Date.now);
  const [sheet, modal] = useState(""),
    [selected, select] = useState<Entry>(),
    [warning, warn] = useState("");
  const [undo, previous] = useState<Data>(),
    [online, connect] = useState(navigator.onLine);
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
              "Backup pending. Check sign-in and cloud revision in Profile.",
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
      data.items.some((e) => e.kind === "checkin" && e.date === date)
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
    const chatChanged = !restore && next.chat !== data.chat;
    previous(chatChanged ? undefined : data);
    if (p.haptic) navigator.vibrate?.(12);
    queue.current = queue.current
      .then(() => save(valid, restore))
      .catch(() =>
        warn(
          "Changes are in memory only. Export your data before reloading. Check storage or other open tabs.",
        ),
      )
      .then(() => {
        if (!chatChanged && sheet)
          modal((current) => (current === sheet ? "" : current));
      });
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
                item.kind === "checkin" &&
                e.kind === "checkin" &&
                item.date === e.date
              ),
          ),
        ],
      });
    },
  };
  return (
    <>
      <main>
        <header className="mast">
          <strong>
            <Sunrise /> REBIRTH
          </strong>
          <button className="sos" onClick={() => open("Craving support")}>
            <Wind size={18} /> Craving help
          </button>
        </header>
        {!online && <small>Offline · saved on this device</small>}
        {warning && <p role="alert">{warning}</p>}
        <div key={page} className="page">
          {page === "Home" && <Home ui={ui} />}
          {page === "Achievements" && <Achievements ui={ui} />}
          {page === "Coach" && <Coach ui={ui} />}
          {page === "Profile" && (
            <>
              <Profile key={JSON.stringify(p)} ui={ui} />
              <details>
                <summary>Backup and restore</summary>
                <Backup data={data} restore={(d) => update(d, true)} />
              </details>
            </>
          )}
        </div>
      </main>
      <nav>
        {Object.entries(nav).map(([name, Icon]) => (
          <button
            key={name}
            aria-current={page === name ? "page" : undefined}
            onClick={() => go(name)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </nav>
      {undo && !sheet && page !== "Coach" && (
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
        <Sheet key={sheet} title={sheet} close={() => modal("")}>
          <datalist id="triggers">
            {triggers.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </datalist>
          {sheet === "Craving support" ? (
            <Support ui={ui} />
          ) : (
            <Action key={date} title={sheet} ui={ui} selected={selected} />
          )}
        </Sheet>
      )}
    </>
  );
}
