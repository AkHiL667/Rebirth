import { useState } from "react";
import { day, recovery, remaining } from "./model";
import { UI } from "./shared";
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
      <h3>{p.messageTitle || "When cravings hit"}</h3>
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
