// Keys and prompts stay server-side. Never send the chat transcript or room credentials.
export async function studyAssist(question, followup, key, request = fetch) {
  const models = [
    ...new Set([
      process.env.GEMINI_MODEL || "gemini-3.5-flash",
      process.env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite",
    ]),
  ];
  if (key)
    for (const model of models) {
      try {
        const r = await request(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            signal: AbortSignal.timeout(8500),
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": key,
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text: "You are a CBSE Class 10 study tutor. Answer only questions about the supplied study card. For a hint, give one useful step without the final answer. For a follow-up, explain clearly in under 120 words. Use plain text.",
                  },
                ],
              },
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `Subject: ${question.subject}. Topic: ${question.topic}. Card: ${question.text}\nRequest: ${followup || "Give me a hint."}`,
                    },
                  ],
                },
              ],
              generationConfig: { maxOutputTokens: 1500 },
            }),
          },
        );
        if (!r.ok) {
          if (r.status === 401) break;
          continue;
        }
        const data = await r.json(),
          candidate = data.candidates?.[0];
        if (
          data.promptFeedback?.blockReason ||
          candidate?.finishReason === "SAFETY"
        )
          break;
        const text = candidate?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text || "")
          .join("")
          .trim();
        if (text) return { hint: text, by: model };
      } catch {
        /* A timeout, transport failure or malformed response should not break practice. */
      }
    }
  return { hint: question.hint, by: "Card hint", offline: true };
}
