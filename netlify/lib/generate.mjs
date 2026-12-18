import { createHash, randomUUID } from "node:crypto";
import { topicGroups } from "../../projects/pairprep/src/syllabus.js";
import { subjects, topics } from "../../projects/pairprep/src/subjects.js";
export const fingerprint = (s) =>
  createHash("sha256")
    .update(
      s
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, ""),
    )
    .digest("hex");
export function validScope(subject, topic) {
  return (
    Object.hasOwn(subjects, subject) &&
    typeof topic === "string" &&
    (!topic || topics[subject].includes(topic))
  );
}
export async function generateQuestion({
  subject,
  topic = "",
  seen = [],
  key,
  request = fetch,
}) {
  if (!validScope(subject, topic)) throw Error("Invalid subject or topic.");
  if (!key) throw Error("Gemini is not configured.");
  const used = new Set(seen.map((q) => fingerprint(q.text)));
  const group =
    topic &&
    Object.entries(topicGroups[subject]).find(([, list]) =>
      list.includes(topic),
    )?.[0];
  const prompt = `Create ONE original, self-contained CBSE Class 10 ${subjects[subject].name} practice question for 2026–27. ${group ? `Unit or assessment context: ${group}.` : ""} Never claim this is a past paper or invent an exam year or source. Include all information needed; do not rely on diagrams or external passages. Topic must be one of: ${JSON.stringify(topic ? [topic] : topics[subject])}. Supply a short hint, not the answer. Return only JSON with text, topic, hint and an integer marks (1–6). Vary the context and wording. Request variation: ${randomUUID()}. Do not repeat these previously used questions: ${JSON.stringify(seen.slice(-40).map((q) => q.text))}`;
  for (const model of new Set([
    process.env.GEMINI_MODEL || "gemini-3.5-flash",
    process.env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite",
  ])) {
    try {
      const r = await request(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          signal: AbortSignal.timeout(12000),
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              maxOutputTokens: 2000,
            },
          }),
        },
      );
      if (!r.ok) {
        if (r.status === 401) break;
        continue;
      }
      const d = await r.json(),
        c = d.candidates?.[0];
      if (d.promptFeedback?.blockReason || c?.finishReason === "SAFETY") break;
      const x = JSON.parse(
        c?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text || "")
          .join("") || "{}",
      );
      if (
        typeof x.text !== "string" ||
        x.text.trim().length < 12 ||
        x.text.length > 2600 ||
        !topics[subject].includes(x.topic) ||
        (topic && topic !== x.topic) ||
        !Number.isInteger(x.marks) ||
        x.marks < 1 ||
        x.marks > 6 ||
        typeof x.hint !== "string" ||
        !x.hint.trim() ||
        x.hint.length > 700 ||
        used.has(fingerprint(x.text))
      )
        continue;
      return {
        subject,
        topic: x.topic,
        text: x.text.trim(),
        marks: x.marks,
        hint: x.hint.trim(),
        generated: true,
      };
    } catch {
      /* Try the next configured Gemini model. */
    }
  }
  throw Error("Gemini could not create a fresh question. Please try again.");
}
