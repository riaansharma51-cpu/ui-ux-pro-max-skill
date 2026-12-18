import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";

import media from "../src/media.json" with { type: "json" };
import { subjects, topics } from "../src/subjects.js";
import { studyAssist } from "../../../netlify/lib/study-assist.mjs";
test("five subjects with topic metadata and no question bank", async () => {
  assert.equal(Object.keys(subjects).length, 5);
  for (const id of Object.keys(subjects)) assert.ok(topics[id].length >= 2);
  await assert.rejects(
    access(new URL("../src/questions.json", import.meta.url)),
    { code: "ENOENT" },
  );
});
test("media assets exist for every pack entry", async () => {
  for (const s of media.stickers)
    await access(
      new URL("../public/stickers/" + s.id + ".webp", import.meta.url),
    );
  assert.equal(new Set(media.gifs.map(([id]) => id)).size, media.gifs.length);
  for (const pack of ["Love notes", "Better together", "Study club"])
    assert.ok(media.gifs.filter(([, , group]) => group === pack).length >= 6);
  for (const [id] of media.gifs)
    for (const ext of ["gif", "webp"])
      await access(new URL(`../public/${id}.${ext}`, import.meta.url));
});
test("study assist tries primary, backup, then the offline card hint", async () => {
  const base = {
      subject: "english",
      topic: "Grammar",
      text: "Test card content",
      hint: "Test hint",
    },
    calls = [];
  const r = await studyAssist(
    base,
    "Explain the first step",
    "test-only",
    async (url, init) => {
      calls.push(url);
      assert.ok(init.body.includes(base.text));
      return calls.length === 1
        ? new Response(null, { status: 503 })
        : Response.json({
            candidates: [
              { content: { parts: [{ text: "A classroom hint." }] } },
            ],
          });
    },
  );
  assert.equal(calls.length, 2);
  assert.match(calls[0], /gemini-3\.5-flash:/);
  assert.match(calls[1], /gemini-3\.1-flash-lite:/);
  assert.equal(r.hint, "A classroom hint.");
  let n = 0;
  const v = await studyAssist(base, "", "test-only", async () => {
    n++;
    throw new Error("No connection");
  });
  assert.equal(n, 2);
  assert.equal(v.hint, base.hint);
  assert.equal(v.offline, true);
  await studyAssist(base, "", "", () =>
    assert.fail("Missing key should never call network"),
  );
});

test("every browseable topic is unique in its subject and accepted by generation", async () => {
  const { topicGroups, syllabusSources } = await import("../src/syllabus.js");
  const { validScope } = await import("../../../netlify/lib/generate.mjs");
  const examples = {
    maths: [
      "Quadratic equations",
      "Heights and distances",
      "Mode of grouped data",
    ],
    english: [
      "The Proposal",
      "For Anne Gregory",
      "Bholi",
      "Reported speech: questions",
    ],
    sst: [
      "Nationalism in India",
      "Manufacturing Industries",
      "Political Parties",
      "The Age of Industrialisation",
    ],
    science: [
      "Mendel’s laws and inheritance crosses",
      "Ohm’s law and V–I graphs",
      "Embryo of a dicot seed",
    ],
    ai: ["Green Skills II", "Bag of words and TF-IDF", "Advanced Python"],
  };
  for (const [id, groups] of Object.entries(topicGroups)) {
    assert.deepEqual(topics[id], Object.values(groups).flat());
    assert.equal(topics[id].length, new Set(topics[id]).size);
    assert.ok(topics[id].length >= 50);
    assert.ok(topics[id].every((t) => validScope(id, t)));
    assert.ok(examples[id].every((t) => topics[id].includes(t)));
    assert.match(syllabusSources[id], /^https:\/\/cbseacademic\.nic\.in\//);
  }
  assert.ok(!validScope("maths", "Bholi"));
});
