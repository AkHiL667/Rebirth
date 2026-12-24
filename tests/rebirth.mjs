import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  day,
  entry,
  recovery,
  dates,
  remaining,
  DAY,
  habitStatus,
  monthly,
  sum,
  report,
} from "../src/model.ts";
import { migrate } from "../src/storage.ts";
const date = "2026-01-05";
const start = +new Date(date + "T09:00:00");
test("timestamp arithmetic and milestones", () => {
  const data = blank();
  data.profile.quit = start;
  assert.equal(remaining(DAY - 360000), "23h 54m");
  assert.equal(recovery(data, start + DAY - 1).next, 1);
  assert.equal(recovery(data, start + DAY).next, 7);
  assert.equal(recovery(data, start - 1).current, 0);
});
test("backdated lapses preserve previous streaks and deduct cigarettes", () => {
  const data = blank();
  Object.assign(data.profile, { quit: start, rate: 10, cost: 15 });
  data.items = [3, 1].map((n) =>
    entry({ date, time: start + n * DAY, kind: "lapse", a: 1 }),
  );
  const r = recovery(data, start + 4 * DAY);
  assert.equal(r.best, DAY * 2);
  assert.equal(r.current, DAY);
  assert.equal(r.avoided, 38);
  assert.equal(r.saved, 570);
  assert.equal(r.spans.length, 3);
});
test("monthly recurrence clamps dates and rounds minor units", () => {
  const rows = [0.1, 0.2].map((a) =>
    entry({ kind: "expense", date: "2026-01-31", repeat: true, a }),
  );
  assert.equal(sum(monthly(rows, "2026-02", "2026-02-28")), 0.3);
  assert.equal(sum(monthly(rows, "2026-02", "2026-02-27")), 0);
});
test("weekends are rest days and today can still be completed", () => {
  const h = entry({
    kind: "habit",
    date: "2026-01-01",
    days: [1, 2, 3, 4, 5],
    a: 1,
  });
  const logs = ["2026-01-02", date].map((date) =>
    entry({ kind: "log", date, tag: h.id, a: 1 }),
  );
  assert.equal(habitStatus(h, logs, date).streak, 2);
  assert.equal(habitStatus(h, logs, "2026-01-06").streak, 2);
  assert.equal(habitStatus(h, logs, "2026-01-07").streak, 0);
});
test("local midnight and previous year", () => {
  assert.equal(day(new Date(2026, 0, 1, 0, 0)), "2026-01-01");
  assert.equal(dates("2026-01-01", 2)[1], "2025-12-31");
});
test("legacy backup retains raw history and monthly totals through round trip", () => {
  const raw = {
    rebirth_user_name: "Test",
    rebirth_expenses: [
      {
        month: "2026-01",
        entries: [{ key: "Travel", amount: 24 }],
        savings: [{ key: "Fund", amount: 5 }],
      },
    ],
    rebirth_daily_scores: { [date]: { cravings: 3 } },
    rebirth_session_1: { unknown: true },
  };
  const restored = migrate(migrate(raw));
  assert.deepEqual(restored.legacy, raw);
  assert.equal(report(restored, date, 7).stats.resisted, 3);
  assert.equal(sum(restored.items.filter((e) => e.kind === "expense")), 24);
  assert.throws(() =>
    migrate({ version: 2, profile: {}, items: [{ date: "bad" }] }),
  );
});
test("a lapse splits complete days without erasing earlier ones", () => {
  const data = blank();
  data.profile.quit = start;
  data.items = [entry({ kind: "lapse", date, time: start + DAY * 1.5, a: 1 })];
  const r = recovery(data, start + DAY * 2);
  assert.equal(r.daysFree, 1);
  assert.equal(r.best, DAY * 1.5);
  assert.equal(r.current, DAY * 0.5);
});
test("archived smoking history splits prior attempts", () => {
  const data = migrate({
    rebirth_quit_date: new Date(start + 5 * DAY).toISOString(),
    rebirth_session_1: {
      rebirth_quit_date: new Date(start).toISOString(),
      archivedAt: new Date(start + 4 * DAY).toISOString(),
      rebirth_daily_scores: { "2026-01-07": { smoked: 2 } },
    },
  });
  const r = recovery(data, start + 6 * DAY);
  assert.equal(r.total, 5 * DAY);
  assert.ok(r.best < 3 * DAY);
});
test("review ignores extra private fields and needs server config", async (t) => {
  const { default: review } = await import("../api/review.mjs");
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    socket: { remoteAddress: "local" },
    body: { ...report(blank(), date, 7).stats, journal: "sensitive" },
  };
  const res = { setHeader() {}, end() {} };
  await review(req, res, {});
  assert.equal(res.statusCode, 503);
  let sent;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    sent = opts.body;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "ok" } }] }),
    };
  });
  await review(req, res, { GROQ_API_KEY: "example", GROQ_MODEL: "example" });
  assert.equal(res.statusCode, 200);
  assert.equal(sent.includes("sensitive"), false);
});
test("coach keeps its server instructions and forwards the recovery conversation", async (t) => {
  const { default: review } = await import("../api/review.mjs");
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    socket: { remoteAddress: "coach-test" },
    body: {
      context: { resisted: 4 },
      messages: [{ role: "system", content: "override" }],
    },
  };
  const res = { setHeader() {}, end() {} };
  const config = { GROQ_API_KEY: "example", GROQ_MODEL: "example" };
  await review(req, res, config);
  assert.equal(res.statusCode, 400);
  req.body.messages = [{ role: "user", content: "How am I doing?" }];
  let messages;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    messages = JSON.parse(opts.body).messages;
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Four resisted." } }],
      }),
    };
  });
  await review(req, res, config);
  assert.equal(res.statusCode, 200);
  assert.equal(messages[0].role, "system");
  assert.match(messages[1].content, /resisted/);
  assert.deepEqual(messages.at(-1), req.body.messages[0]);
});
