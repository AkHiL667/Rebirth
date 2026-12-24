const fields = [
  "days",
  "cravings",
  "resisted",
  "workoutDays",
  "spending",
  "checkins",
];
const limits = new Map();
export default async function review(req, res, config = process.env) {
  res.setHeader("Content-Type", "application/json");
  const send = (status, body = {}) => {
    res.statusCode = status;
    res.end(JSON.stringify(body));
  };
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return send(405);
  if (!config.GROQ_API_KEY || !config.GROQ_MODEL) return send(503);
  const client = req.socket.remoteAddress;
  const now = Date.now();
  if (now - (limits.get(client) || 0) < 10000) return send(429);
  try {
    let body = req.body;
    if (!body) {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 1024) return send(413);
      }
      body = JSON.parse(raw);
    }
    if (
      !fields.every(
        (k) => Number.isFinite(body[k]) && body[k] >= 0 && body[k] <= 1e12,
      )
    )
      return send(400);
    const stats = Object.fromEntries(fields.map((k) => [k, body[k]]));
    limits.set(client, now);
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + config.GROQ_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: config.GROQ_MODEL,
          max_tokens: 300,
          messages: [
            {
              role: "system",
              content:
                "Write a two-sentence personal habit review. Give one gentle, practical logging or planning suggestion. Use only the supplied recorded totals. Missing logs are unknown. Avoid medical and financial advice, diagnoses and causal claims.",
            },
            { role: "user", content: JSON.stringify(stats) },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok) return send(502);
    const result = await response.json();
    return send(200, { review: result.choices[0].message.content });
  } catch {
    return send(502);
  }
}
