import { z } from "zod";
import { format, subDays, parseISO, isValid, lastDayOfMonth } from "date-fns";
export const DAY = 86400000;
export const day = (t: number | Date = Date.now()) => format(t, "yyyy-MM-dd");
export const local = (t = Date.now()) => format(t, "yyyy-MM-dd'T'HH:mm:ss");
export const dates = (end: string, n: number) =>
  Array.from({ length: n }, (_, i) => day(subDays(parseISO(end), i)));
export const id = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const num = z.number().finite().nonnegative().max(1e13).default(0);
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((d) => isValid(parseISO(d)));
const str = z.string().max(10000).default("");
// Entry slots by kind: habit = target / weekly target / importance,
// urge = before / after / legacy count, journal = mood / energy / stress,
// set = load / reps, meal = kcal / protein, attempt = duration / smoked.
// Other measurements and monetary amounts use the first slot.
const item = z.object({
  id: z.string().min(1),
  kind: z.enum([
    "lapse",
    "checkin",
    "urge",
    "habit",
    "log",
    "weight",
    "set",
    "meal",
    "split",
    "expense",
    "income",
    "deposit",
    "goal",
    "budget",
    "journal",
    "letter",
    "memory",
    "reward",
    "attempt",
    "gym",
    "note",
  ]),
  date,
  time: z.number().finite().min(0).max(8640000000000000).default(0),
  name: str,
  note: str,
  tag: str,
  unit: str,
  a: num,
  b: num,
  c: num,
  days: z.array(z.number().int().min(0).max(6)).default([]),
  repeat: z.boolean().default(false),
  photo: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/)
    .optional(),
  fields: z.record(z.string()).default({}),
});
export const schema = z.object({
  version: z.literal(2),
  profile: z.object({
    name: str,
    quit: z.number().min(0).max(8640000000000000).default(0),
    rate: num,
    cost: num,
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .default("INR"),
    reason: str,
    reasonTitle: str,
    messageTitle: str,
    message: str,
    phone: z
      .string()
      .regex(/^[+0-9 ()-]*$/)
      .default(""),
    playlist: z
      .string()
      .regex(/^$|^https:\/\//)
      .default(""),
    goal: num,
    target: num,
    height: num,
    protein: num,
    calories: num,
    focus: str,
    hidden: z.array(z.string()).default([]),
    score: z.boolean().default(false),
    haptic: z.boolean().default(false),
    reminder: str,
  }),
  items: z.array(item),
  chat: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(6000),
      }),
    )
    .default([]),
  legacy: z.record(z.unknown()).default({}),
});
export type Data = z.infer<typeof schema>;
export type Entry = z.infer<typeof item>;
export type Draft = Partial<Entry> & Pick<Entry, "kind" | "date">;
export const entry = (v: Draft): Entry => item.parse({ id: id(), ...v });
export const blank = (): Data =>
  schema.parse({ version: 2, profile: {}, items: [] });
export function duration(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
}
export function remaining(ms: number) {
  const [d, h, m, s] = duration(ms);
  return [
    d && d + "d",
    h && h + "h",
    m && m + "m",
    !d && !h && !m ? s + "s" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export const sum = (list: Entry[]) =>
  list.reduce((total, e) => total + Math.round(e.a * 100), 0) / 100;
export function recovery(data: Data, now: number) {
  const { quit, rate, cost, goal } = data.profile;
  const lapses = data.items
    .filter((e) => e.kind === "lapse" && e.time >= quit && e.time <= now)
    .sort((a, b) => a.time - b.time);
  const starts =
    quit && quit <= now ? [quit, ...lapses.map((e) => e.time)] : [];
  const spans = starts.map((start, i) => ({
    start,
    length: (starts[i + 1] ?? now) - start,
  }));
  const current = spans.at(-1)?.length ?? 0;
  const past = data.items.filter((e) => e.kind === "attempt");
  const best = Math.max(
    current,
    ...spans.map((e) => e.length),
    ...past.map((e) => e.a),
  );
  // Count completed 24-hour blocks separately within each uninterrupted streak.
  const daysFree =
    spans.reduce((s, e) => s + Math.floor(e.length / DAY), 0) +
    past.reduce((s, e) => s + Math.floor(e.a / DAY), 0);
  const total = spans.reduce((s, e) => s + e.length, 0) + sum(past);
  const avoided = Math.max(
    0,
    Math.floor((total / DAY) * rate) -
      sum(lapses) -
      past.reduce((s, e) => s + e.b, 0),
  );
  const milestones = [
    ...new Set([
      1,
      7,
      20,
      30,
      60,
      90,
      180,
      365,
      730,
      goal,
      ...data.items.filter((e) => e.kind === "reward").map((e) => e.a),
    ]),
  ]
    .filter(Boolean)
    .sort((a, b) => a - b);
  const next =
    goal * DAY > current
      ? goal
      : (milestones.find((n) => n * DAY > current) ?? 0);
  return {
    current,
    spans,
    best,
    daysFree,
    total,
    avoided,
    saved: avoided * cost,
    next,
    milestones,
    lapses,
  };
}
export function monthly(items: Entry[], month: string, through: string) {
  return items
    .filter((e) => ["expense", "income", "deposit"].includes(e.kind))
    .flatMap((e) => {
      if (e.date.startsWith(month)) return e.date <= through ? [e] : [];
      if (
        !e.repeat ||
        e.date.slice(0, 7) >= month ||
        (e.fields.stop && month >= e.fields.stop)
      )
        return [];
      const last = day(lastDayOfMonth(parseISO(month + "-01")));
      const due = [last, month + e.date.slice(7)].sort()[0];
      return due <= through ? [{ ...e, date: due }] : [];
    });
}
export function habitStatus(h: Entry, logs: Entry[], date: string) {
  const records = logs.filter((e) => e.kind === "log" && e.tag === h.id);
  const byDay = new Map(records.map((e) => [e.date, e.a]));
  const scheduled = (d: string) =>
    d >= h.date && h.days.includes(parseISO(d).getDay());
  const complete = (d: string) => (byDay.get(d) ?? 0) >= h.a;
  let streak = 0;
  for (const d of dates(date, Math.max(7, records.length * 7 + 7))) {
    if (d < h.date) break;
    if (!scheduled(d)) continue;
    if (complete(d)) streak++;
    else if (d !== date) break;
  }
  const week = dates(date, ((parseISO(date).getDay() + 6) % 7) + 1).filter(
    (d) => scheduled(d) && complete(d),
  ).length;
  return { scheduled, complete, streak, week, value: byDay.get(date) };
}
export function report(data: Data, end: string, count: number) {
  const range = dates(end, count);
  const events = data.items.filter((e) => range.includes(e.date));
  const urges = events.filter((e) => e.kind === "urge");
  const passed = urges.filter((e) => e.repeat);
  const workouts = new Set(
    events.filter((e) => ["set", "gym"].includes(e.kind)).map((e) => e.date),
  );
  const weights = events
    .filter((e) => e.kind === "weight" && e.a)
    .sort((a, b) => a.date.localeCompare(b.date));
  const expenses = [...new Set(range.map((d) => d.slice(0, 7)))]
    .flatMap((m) => monthly(data.items, m, end))
    .filter(
      (e) =>
        e.kind === "expense" && range.includes(e.date) && !e.fields.monthOnly,
    );
  const stats = {
    days: count,
    cravings: sum(urges.map((e) => ({ ...e, a: e.c || 1 }))),
    resisted: sum(passed.map((e) => ({ ...e, a: e.c || 1 }))),
    workoutDays: workouts.size,
    spending: sum(expenses),
    checkins: events.filter((e) => e.kind === "journal").length,
  };
  const lines: string[] = [];
  const rated = urges.filter((e) => e.a && e.b);
  if (rated.length >= 2) {
    const change = rated.reduce((s, e) => s + e.b - e.a, 0) / rated.length;
    lines.push(
      "Average change in craving intensity · " +
        change.toFixed(1) +
        " points across " +
        rated.length +
        " sessions",
    );
  }
  function frequent(values: string[], label: string) {
    const counts = new Map<string, number>();
    for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 2)
      lines.push(label + " · " + top[0] + " (" + top[1] + " sessions)");
  }
  frequent(
    urges.map((e) => e.tag),
    "Most logged trigger",
  );
  frequent(
    urges.filter((e) => e.time).map((e) => format(e.time, "ha")),
    "Frequent craving hour",
  );
  const strategies = [...new Set(urges.map((e) => e.name).filter(Boolean))]
    .map((name) => ({
      name,
      total: urges.filter((e) => e.name === name).length,
      wins: passed.filter((e) => e.name === name).length,
    }))
    .filter((v) => v.total >= 2)
    .sort((a, b) => b.wins / b.total - a.wins / a.total);
  const best = strategies[0];
  if (best && best.wins)
    lines.push(
      "Try " +
        best.name.toLowerCase() +
        " next time. Cravings passed in " +
        best.wins +
        " of " +
        best.total +
        " sessions with it.",
    );
  if (weights.length > 1)
    lines.push(
      "Weight change · " +
        (weights.at(-1)!.a - weights[0].a).toFixed(1) +
        " kg",
    );
  const habits = data.items.filter((e) => e.kind === "habit");
  const logs = events.filter((e) => e.kind === "log");
  const rates = [true, false].map((gym) =>
    logs.filter((e) => workouts.has(e.date) === gym),
  );
  if (rates.every((list) => list.length >= 3))
    lines.push(
      "Logged habits reaching target on workout days vs other days · " +
        rates
          .map(
            (list) =>
              Math.round(
                (100 *
                  list.filter(
                    (e) =>
                      e.a >=
                      (habits.find((h) => h.id === e.tag)?.a ?? Infinity),
                  ).length) /
                  list.length,
              ) + "%",
          )
          .join(" vs ") +
        ". Association only.",
    );
  return { stats, lines };
}
