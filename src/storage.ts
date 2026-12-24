import { blank, type Data, day, entry, schema } from "./model.ts";
import { parseISO } from "date-fns";
import { z } from "zod";

export function legacyRecords() {
  const records: Record<string, unknown> = {};
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith("rebirth_") && key !== "notification-settings")
      continue;
    const raw = localStorage.getItem(key);
    try {
      records[key] = JSON.parse(raw!);
    } catch {
      records[key] = raw;
    }
  }
  return records;
}
export function migrate(raw: unknown): Data {
  const old = z.record(z.unknown()).parse(raw);
  if ("version" in old) return schema.parse(old);
  if (!Object.keys(old).some((k) => k.startsWith("rebirth_")))
    throw Error("Unknown format");
  const data = blank();
  data.legacy = old;
  const p = data.profile;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const amount = (v: unknown) =>
    Number(v) > 0 && Number(v) < 1e10 ? Number(v) : 0;
  const stamp = (v: unknown) => Date.parse(text(v)) || 0;
  const rows = (v: unknown) =>
    z.array(z.record(z.unknown())).catch([]).parse(v);
  const stats = z.record(z.unknown()).catch({}).parse(old.rebirth_custom_stats);
  p.name = text(old.rebirth_user_name);
  p.quit = Math.max(0, stamp(old.rebirth_quit_date));
  p.rate = amount(stats.customCigarettesPerDay);
  p.cost = amount(stats.costPerCigarette);
  for (const row of rows(old.rebirth_gym_log))
    data.items.push(
      entry({
        kind: "weight",
        date: text(row.date),
        a: amount(row.weight),
        note: text(row.notes),
      }),
    );
  for (const row of rows(old.rebirth_daily_checkins))
    data.items.push(
      entry({
        kind: "journal",
        date:
          typeof row.timestamp === "number"
            ? day(row.timestamp)
            : text(row.date),
        a: amount(row.mood),
        note: text(row.notes),
      }),
    );
  for (const row of rows(old.rebirth_expenses)) {
    const date = text(row.month) + "-01";
    for (const kind of ["expense", "deposit"] as const)
      for (const e of rows(kind === "expense" ? row.entries : row.savings))
        data.items.push(
          entry({
            kind,
            date,
            a: amount(e.amount),
            name: text(e.key),
            fields: { monthOnly: "yes" },
          }),
        );
    if (row.notes)
      data.items.push(entry({ kind: "note", date, note: text(row.notes) }));
  }
  for (const row of rows(old.rebirth_user_goals))
    data.items.push(
      entry({
        kind: "memory",
        name: text(row.text),
        date: day(stamp(row.createdAt) || Date.now()),
        photo: text(row.image).startsWith("data:image/jpeg;base64,")
          ? text(row.image)
          : undefined,
      }),
    );
  for (const [date, row] of Object.entries(
    z.record(z.record(z.unknown())).catch({}).parse(old.rebirth_daily_scores),
  )) {
    if (amount(row.gym))
      data.items.push(entry({ kind: "gym", date, a: amount(row.gym) }));
    if (amount(row.cravings))
      data.items.push(
        entry({
          kind: "urge",
          date,
          c: amount(row.cravings),
          repeat: true,
          note: "Legacy daily count",
        }),
      );
    if (amount(row.smoked))
      data.items.push(
        entry({
          kind: "lapse",
          date,
          a: amount(row.smoked),
          time: Math.min(
            Date.now(),
            Math.max(day(p.quit) === date ? p.quit : 0, +parseISO(date)),
          ),
          note: "Legacy count · exact time unknown",
        }),
      );
  }
  for (const [key, value] of Object.entries(old)) {
    if (!key.startsWith("rebirth_session_")) continue;
    const archive = z.record(z.unknown()).catch({}).parse(value);
    const history = z
      .record(z.record(z.unknown()))
      .catch({})
      .parse(archive.rebirth_daily_scores);
    const time = stamp(archive.rebirth_quit_date),
      end = stamp(archive.archivedAt);
    if (!time || end <= time || end > p.quit) continue;
    let start = time;
    for (const date of Object.keys(history).sort()) {
      const smoked = amount(history[date].smoked);
      const lapse = Math.max(start, +parseISO(date));
      if (!smoked || !Number.isFinite(lapse) || date < day(time) || lapse > end)
        continue;
      data.items.push(
        entry({
          kind: "attempt",
          time: start,
          date: day(start),
          a: lapse - start,
          b: smoked,
          note: "Archived attempt · approximate lapse time",
        }),
      );
      start = lapse;
    }
    data.items.push(
      entry({
        kind: "attempt",
        time: start,
        date: day(start),
        a: end - start,
        note: "Archived attempt",
      }),
    );
  }
  return schema.parse(data);
}
type Snapshot = { data: Data; revision: number };
let db: IDBDatabase;
let revision = 0;
export async function openStore() {
  db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("rebirth-private", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("records");
    request.onsuccess = () => resolve(request.result);
    request.onerror = request.onblocked = () =>
      reject(Error("Storage unavailable"));
  });
  const saved = await new Promise<Snapshot>((resolve, reject) => {
    const read = db
      .transaction("records")
      .objectStore("records")
      .get("current");
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
  if (saved) {
    const valid = schema.parse(saved.data);
    revision = saved.revision;
    return valid;
  }
  let raw = {};
  try {
    raw = legacyRecords();
  } catch {
    return blank();
  }
  return Object.keys(raw).some((k) => k.startsWith("rebirth_"))
    ? migrate(raw)
    : blank();
}
export function save(data: Data, restore = false) {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("records", "readwrite");
    const store = tx.objectStore("records");
    const read = store.get("current");
    read.onsuccess = () => {
      if ((read.result?.revision ?? 0) !== revision) {
        tx.abort();
        return;
      }
      if (restore && read.result) store.put(read.result, "previous");
      store.put({ revision: revision + 1, data }, "current");
    };
    tx.oncomplete = () => {
      revision++;
      resolve();
    };
    tx.onabort = () =>
      reject(
        Error(
          "Storage full or another tab changed your data. Export before reloading.",
        ),
      );
  });
}
export function download(data: Data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = "rebirth-" + day() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function photo(file: File) {
  if (!file?.size) return;
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const scale = Math.min(1, 1100 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = image.width * scale;
    canvas.height = image.height * scale;
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.84);
  } finally {
    URL.revokeObjectURL(src);
  }
}
