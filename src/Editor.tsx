import { useState } from "react";
import { day, entry, Entry, local, Data, Draft } from "./model";
import { photo } from "./storage";
import { UI } from "./shared";
const modules = ["Habits", "Fitness", "Finance", "Journal"];
const actions: Record<string, Entry["kind"]> = {
  "New habit": "habit",
  "Edit habit": "habit",
  "Log habit": "log",
  "Log a lapse": "lapse",
  Milestone: "reward",
  "Daily check-in": "journal",
  "Weigh in": "weight",
  "Log set": "set",
  Meal: "meal",
  "Workout split": "split",
  Transaction: "expense",
  "Savings goal": "goal",
  Budget: "budget",
  Letter: "letter",
  Memory: "memory",
};
export function Editor({
  ui,
  title,
  selected,
}: {
  ui: UI;
  title: string;
  selected?: Entry;
}) {
  const { data, date, update, add } = ui,
    p = data.profile;
  const kind = actions[title];
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [when, setWhen] = useState(
    selected && kind !== "log" ? selected.date || date : date,
  );
  const [unit, setUnit] = useState(selected?.unit || "Done");
  const [type, setType] = useState("expense");
  const daily = ["journal", "weight", "log", "budget"].includes(kind);
  const row = daily
    ? data.items.find(
        (e) =>
          e.kind === kind &&
          (kind === "budget"
            ? e.date.slice(0, 7) === when.slice(0, 7)
            : e.date === when) &&
          (kind !== "log" || e.tag === selected?.id),
      )
    : selected;
  const [exercise, setExercise] = useState(row?.name || "");
  const sets = data.items.filter(
    (e) => e.kind === "set" && e.name === exercise,
  );
  const field = (
    label: string,
    key: string,
    value: string | number = "",
    type = "text",
    required = false,
    min = 0,
    list?: string,
  ) => (
    <label>
      {label}
      <input
        key={key}
        name={key}
        type={type}
        defaultValue={value}
        required={required}
        list={list}
        maxLength={200}
        min={type === "number" ? min : undefined}
        max={type === "number" ? 1000000000 : undefined}
        step={type === "number" ? ".01" : undefined}
      />
    </label>
  );
  const area = (label: string, key: string, value = "") => (
    <label>
      {label}
      <textarea name={key} maxLength={5000} defaultValue={value} />
    </label>
  );
  const check = (label: string, key: string, value = false) => (
    <label className="inline">
      <input type="checkbox" name={key} defaultChecked={value} />
      {label}
    </label>
  );
  const number = (label: string, key: string, value?: number) =>
    field(label, key, value, "number", true, 0.01);
  const schedule = (
    <fieldset>
      <legend>Active days</legend>
      <div className="week">
        {"SMTWTFS".split("").map((s, i) => (
          <label key={i}>
            {s}
            <input
              type="checkbox"
              name="days"
              value={i}
              defaultChecked={row?.days.includes(i) ?? true}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const n = (key: string) => Number(get(key));
    setBusy(true);
    try {
      if (title === "Your plan") {
        if (!Number.isInteger(n("goal")))
          throw Error("Enter a whole number of days.");
        if (!/^[+0-9 ()-]*$/.test(get("phone")))
          throw Error("Check the trusted phone number.");
        const quit = get("quit") ? +new Date(get("quit")) : p.quit;
        if (quit > Date.now() || !Number.isFinite(quit))
          throw Error("Choose a valid time in the past.");
        if (
          p.quit &&
          quit !== p.quit &&
          data.items.some(
            (e) => e.kind === "lapse" && e.time < quit && e.time >= p.quit,
          )
        )
          throw Error(
            "Keep the original quit date before your lapses. Each lapse already starts a fresh streak.",
          );
        const profile = {
          ...p,
          quit,
          name: get("name"),
          goal: n("goal"),
          rate: n("rate"),
          cost: n("cost"),
          currency: get("currency").toUpperCase(),
          reason: get("reason"),
          message: get("message"),
          focus: get("focus"),
          phone: get("phone"),
          playlist: get("playlist"),
          height: n("height"),
          target: n("target"),
          protein: n("protein"),
          calories: n("calories"),
          hidden: modules.filter((m) => !get(m)),
          score: !!get("score"),
          haptic: !!get("haptic"),
          reminder: get("reminder"),
        };
        const items = [...data.items];
        if (
          n("weight") &&
          !items.some((e) => e.kind === "weight" && e.date === date)
        )
          items.push(entry({ kind: "weight", date, a: n("weight") }));
        for (const name of form.getAll("habit"))
          items.push(
            entry({
              kind: "habit",
              date,
              name: String(name),
              unit: "Done",
              a: 1,
              b: 7,
              c: 1,
              days: [0, 1, 2, 3, 4, 5, 6],
            }),
          );
        update({ ...data, profile, items });
        return;
      }
      const draft: Draft = {
        kind,
        date: when,
        name: get("name"),
        note: get("note"),
        a: n("a"),
        b: n("b"),
        c: n("c"),
        tag: get("tag"),
        unit,
        repeat: !!get("repeat"),
        days: form.getAll("days").map(Number),
        photo: (await photo(form.get("photo") as File)) ?? row?.photo,
      };
      if (row?.id && kind !== "set" && kind !== "meal") draft.id = row.id;
      if (kind === "habit" && selected) draft.date = selected.date;
      if (kind === "lapse") {
        draft.time = +new Date(get("time"));
        draft.date = day(draft.time);
        if (
          draft.time > Date.now() ||
          draft.time < p.quit ||
          !Number.isInteger(draft.a)
        )
          throw Error(
            "Use a whole cigarette count and a time between quitting and now.",
          );
      }
      if (kind === "log") {
        if (selected!.unit === "Done" && draft.a > 1)
          throw Error("Use 1 for done or 0 for skipped.");
        draft.tag = selected!.id;
      }
      if (kind === "split" && !draft.days.length)
        throw Error("Choose at least one training day.");
      if (kind === "habit") {
        if (unit === "Done") draft.a = 1;
        if (
          !draft.days.length ||
          !Number.isInteger(draft.b) ||
          draft.b > draft.days.length
        )
          throw Error("Choose a weekly target within the active days.");
      }
      if (kind === "expense") {
        draft.kind = type as Entry["kind"];
        if (type !== "expense") draft.repeat = false;
      }
      if (kind === "journal")
        draft.fields = Object.fromEntries(prompts.map((k) => [k, get(k)]));
      if (kind === "set" && !Number.isInteger(draft.b))
        throw Error("Enter whole repetitions.");
      if (
        [
          "set",
          "meal",
          "habit",
          "goal",
          "split",
          "memory",
          "letter",
          "expense",
        ].includes(kind) &&
        !draft.name
      )
        throw Error("Enter a name.");
      if (
        kind === "reward" &&
        data.items.some(
          (e) => e.kind === "reward" && e.id !== draft.id && e.a === draft.a,
        )
      )
        throw Error("Edit the existing reward for that day.");
      if (kind === "reward" && !Number.isInteger(draft.a))
        throw Error("Use whole days.");
      add(draft);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to save. Check your entries.",
      );
    } finally {
      setBusy(false);
    }
  };
  const prompts = [
    "Sleep quality",
    "Cravings",
    "What went well?",
    "What was difficult?",
    "What did you learn?",
    "Tomorrow’s priorities",
  ];
  return (
    <form onSubmit={submit}>
      {title === "Your plan" ? (
        <>
          {field("Your name", "name", p.name)}
          {field("Main goals", "focus", p.focus)}
          <label>
            Quit date and time
            <input
              type="datetime-local"
              name="quit"
              step="1"
              max={local()}
              defaultValue={local(p.quit || Date.now())}
            />
          </label>
          <div className="pair">
            {field("Cigarettes / day", "rate", p.rate, "number")}
            {field("Cost per cigarette", "cost", p.cost, "number")}
          </div>
          <div className="pair">
            <label>
              Currency
              <input
                name="currency"
                pattern="[A-Za-z]{3}"
                required
                defaultValue={p.currency}
              />
            </label>
            {field("Goal in days", "goal", p.goal || 7, "number")}
          </div>
          {area("Why I’m quitting", "reason", p.reason)}
          <details>
            <summary>Craving support</summary>
            {area("Message to myself", "message", p.message)}
            <label>
              Trusted phone
              <input name="phone" type="tel" defaultValue={p.phone} />
            </label>
            <label>
              Playlist URL
              <input
                name="playlist"
                type="url"
                pattern="https://.*"
                defaultValue={p.playlist}
              />
            </label>
          </details>
          <details>
            <summary>Body and nutrition targets</summary>
            {!data.items.some((e) => e.kind === "weight" && e.date === date) &&
              field("Current kg", "weight", "", "number")}
            {field("Target kg", "target", p.target, "number")}
            {field("Height cm", "height", p.height, "number")}
            {field("Calories", "calories", p.calories, "number")}
            {field("Protein g", "protein", p.protein, "number")}
          </details>
          <details>
            <summary>Habits and preferences</summary>
            {[
              "Gym",
              "Reading",
              "Water target",
              "Sleep target",
              "Learning",
              "No unnecessary spending",
            ]
              .filter(
                (name) =>
                  !data.items.some(
                    (e) => e.kind === "habit" && e.name === name,
                  ),
              )
              .map((name) => (
                <label className="inline" key={name}>
                  <input type="checkbox" name="habit" value={name} />
                  {name}
                </label>
              ))}
            <h3>Visible modules</h3>
            {modules.map((m) => (
              <div key={m}>{check(m, m, !p.hidden.includes(m))}</div>
            ))}
            {check("Weighted discipline score", "score", p.score)}
            {check("Haptics where available", "haptic", p.haptic)}
            {field(
              "Daily check-in reminder while open",
              "reminder",
              p.reminder,
              "time",
            )}
          </details>
        </>
      ) : (
        <>
          {!["lapse", "reward", "goal", "split"].includes(kind) && (
            <label>
              {kind === "letter" ? "Unlock on" : "Date"}
              <input
                type="date"
                value={when}
                min={kind === "letter" ? date : undefined}
                max={kind === "letter" ? undefined : date}
                onChange={(e) => setWhen(e.target.value)}
                required
              />
            </label>
          )}
          <div key={daily ? when : title}>
            {kind === "lapse" && (
              <>
                <label>
                  When
                  <input
                    name="time"
                    type="datetime-local"
                    step="1"
                    required
                    max={local()}
                    defaultValue={local()}
                  />
                </label>
                {number("Cigarettes", "a", 1)}
                {field("Trigger", "tag", "", "text", false, 0, "triggers")}
                {field("How did you feel?", "name")}
                <p>
                  Your next streak starts from this moment. Earlier progress
                  stays in your history.
                </p>
              </>
            )}
            {kind === "reward" && (
              <>
                {number("Days", "a", row?.a)}
                {field("Reward", "name", row?.name, "text", true)}
              </>
            )}
            {kind === "habit" && (
              <>
                {field("Habit", "name", row?.name, "text", true)}
                <label>
                  Track
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  >
                    {["Done", "Units", "Minutes"].map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </label>
                {unit !== "Done" && number("Daily target", "a", row?.a)}
                {schedule}
                {number("Weekly target", "b", row?.b || 1)}
                {number("Importance", "c", row?.c || 1)}
                {check("Archive habit", "repeat", row?.repeat)}
              </>
            )}
            {kind === "log" &&
              field(
                selected!.name + " · " + unit,
                "a",
                row?.a ?? selected!.a,
                "number",
                true,
              )}
            {kind === "journal" && (
              <>
                {["Mood", "Energy", "Stress"].map((s, i) => (
                  <label key={s}>
                    {s} · 1–5
                    <select
                      name={"abc"[i]}
                      defaultValue={[row?.a, row?.b, row?.c][i] || ""}
                      required={!i}
                    >
                      <option value="">Choose</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <details>
                  <summary>Detailed reflection</summary>
                  {prompts.map((k) => (
                    <div key={k}>{area(k, k, row?.fields[k])}</div>
                  ))}
                </details>
              </>
            )}
            {kind === "weight" && (
              <>
                {number("Weight in kg", "a", row?.a)}
                {field("Measurements in cm", "name", row?.name)}
              </>
            )}
            {["weight", "memory"].includes(kind) && (
              <label>
                Private photo
                <input type="file" accept="image/*" name="photo" />
              </label>
            )}
            {kind === "set" && (
              <>
                <label>
                  Exercise
                  <input
                    list="exercises"
                    required
                    name="name"
                    value={exercise}
                    onChange={(e) => setExercise(e.target.value)}
                  />
                </label>
                <datalist id="exercises">
                  {[
                    ...new Set([
                      "Squat",
                      "Deadlift",
                      "Bench press",
                      "Row",
                      "Pull-up",
                      "Shoulder press",
                      "Curl",
                      ...data.items
                        .filter((e) => e.kind === "set")
                        .map((e) => e.name),
                    ]),
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </datalist>
                {sets.length > 0 && (
                  <p>
                    Last logged · {sets[0].a} kg × {sets[0].b} reps
                  </p>
                )}
                {field("Load in kg", "a", row?.a, "number")}
                {number("Repetitions", "b", row?.b)}
              </>
            )}
            {kind === "split" && (
              <>
                {field("Routine", "name", row?.name, "text", true)}
                {field(
                  "Exercises, comma separated",
                  "tag",
                  row?.tag,
                  "text",
                  true,
                )}
                {schedule}
              </>
            )}
            {kind === "meal" && (
              <>
                {field("Food or meal", "name", row?.name, "text", true)}
                {number("Calories", "a", row?.a)}
                {field("Protein in g", "b", row?.b, "number")}
              </>
            )}
            {kind === "expense" && (
              <>
                <label>
                  Type
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    {["expense", "income", "deposit"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {field("Category", "name", "", "text", true, 0, "categories")}
                <datalist id="categories">
                  {[
                    ...new Set([
                      "Food",
                      "Travel",
                      "Rent",
                      "Fitness",
                      ...data.items
                        .filter((e) => e.kind === type)
                        .map((e) => e.name),
                    ]),
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </datalist>
                {type === "expense" && check("Repeat monthly", "repeat")}
                {type === "deposit" && (
                  <label>
                    Goal
                    <select name="tag">
                      <option value="">General savings</option>
                      {data.items
                        .filter((e) => e.kind === "goal")
                        .map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </>
            )}
            {["letter", "memory", "goal"].includes(kind) &&
              field("Title", "name", row?.name, "text", true)}
            {["expense", "goal", "budget"].includes(kind) &&
              number("Amount", "a", row?.a)}
            {[
              "memory",
              "letter",
              "lapse",
              "journal",
              "weight",
              "expense",
            ].includes(kind) && area("Notes", "note", row?.note)}
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary">
        {kind === "lapse" ? "Save and recommit" : "Save"}
      </button>
    </form>
  );
}
