import test from "node:test";
import assert from "node:assert/strict";
import { generateQuestion } from "../../../netlify/lib/generate.mjs";
test("generation requires an explicit valid subject and server key", async () => {
  const opts = {
    key: "test-only",
    request: () => assert.fail("unexpected network call"),
  };
  for (const subject of ["", "not-a-subject", "toString"])
    await assert.rejects(generateQuestion({ ...opts, subject }), /Invalid/);
  await assert.rejects(
    generateQuestion({ ...opts, subject: "maths", topic: "Grammar" }),
    /Invalid/,
  );
  await assert.rejects(
    generateQuestion({ ...opts, subject: "maths", key: "" }),
    /not configured/,
  );
});
test("only Gemini creates questions; retry fallback and reject repeated results", async () => {
  let calls = 0;
  const item = {
    text: "Test-only response with sufficient length.",
    marks: 2,
    topic: "Grammar",
    hint: "A test hint.",
  };
  const opts = {
    subject: "english",
    topic: "Grammar",
    key: "test-only",
    request: async (url, init) => {
      calls++;
      assert.match(init.body, /English/);
      if (calls === 1) return new Response(null, { status: 503 });
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({ ...item, year: 2025, paper: "Board" }),
                },
              ],
            },
          },
        ],
      });
    },
  };
  const card = await generateQuestion(opts);
  assert.deepEqual(card, { ...item, subject: "english", generated: true });
  assert.equal(calls, 2);
  await assert.rejects(
    generateQuestion({ ...opts, seen: [card] }),
    /could not create/,
  );
});
