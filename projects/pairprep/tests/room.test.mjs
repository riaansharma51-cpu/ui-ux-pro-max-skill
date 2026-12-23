import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { createRoomHandler } from "../../../netlify/functions/room.mjs";
// Run the same parameterised SQL used by Neon against embedded PostgreSQL.
import { adapter } from "../preview-sql.mjs";
test("demo, two authenticated seats, PostgreSQL persistence and shared practice", async () => {
  const db = new PGlite(),
    app = createRoomHandler(
      () => adapter(db),
      async ({ subject, topic }) => ({
        subject,
        topic: topic || "Real numbers",
        text: "Find the HCF of 72 and 108.",
        marks: 2,
        hint: "Start with the prime factors.",
        generated: true,
      }),
    );
  const call = (body, cookie = "", suffix = "") =>
    app(
      new Request("https://example.test/api/room" + suffix, {
        method: body ? "POST" : "GET",
        headers: { cookie, origin: "https://example.test" },
        body: body && JSON.stringify(body),
      }),
    );
  const orig = { ...process.env };
  try {
    delete process.env.DATABASE_URL;
    delete process.env.SESSION_SECRET;
    delete process.env.DEMO_REQUIRE_LOGIN;
    delete process.env.ENABLE_DEMO_GEMINI;
    assert.equal((await call()).status, 401); // Form is available even without Neon.
    assert.equal((await call({action:"login",key:"11"})).status,503);
    process.env.DATABASE_URL="not a connection URI";
    assert.match((await (await call({action:"login",key:"11"})).json()).error,/raw Neon connection URI/);
    process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
    process.env.SESSION_SECRET = "too short";
    assert.equal((await call({action:"login",key:"11"})).status, 503);
    delete process.env.SESSION_SECRET;
    const first = await call({action:"login",key:"11"});
    assert.equal(first.status, 200);
    const cookie = first.headers.get("set-cookie").split(";")[0];
    const coldStart = createRoomHandler(()=>adapter(db));
    assert.equal((await coldStart(new Request("https://example.test/api/room",{headers:{cookie}}))).status,200);
    assert.equal((await db.query("SELECT id FROM pairprep_private_session")).rows.length,1);
    process.env.SESSION_SECRET = randomBytes(32).toString("hex");
    const keys = ["11", "24"];
    delete process.env.GEMINI_API_KEY;
    assert.equal((await call()).status, 401);
    assert.equal((await call({ action: "login", key: "wrong" })).status, 401);
    const sessions = [];
    for (const key of keys) {
      const r = await call({ action: "login", key });
      assert.match(r.headers.get("set-cookie"), /HttpOnly/);
      sessions.push(r.headers.get("set-cookie").split(";")[0]);
    }
    const [a, b] = sessions;
    assert.deepEqual((await (await call(null, a)).json()).chat, []);
    await call({ action: "send", kind: "text", text: "Hello 📚", seat: 1 }, a);
    let state = await (await call(null, b)).json();
    assert.equal(state.seat, 1);
    assert.equal(state.chat[0].seat, 0);
    assert.equal(state.chat[0].text, "Hello 📚");
    await call({ action: "send", kind: "sticker", text: "rocket" }, a);
    assert.equal(
      (await (await call(null, b)).json()).chat.at(-1).text,
      "rocket",
    );
    assert.equal(
      (await call({ action: "send", kind: "sticker", text: "unknown" }, b))
        .status,
      400,
    );
    assert.equal(
      (await call({ action: "deck", q: 2, duration: 60, topic: "Invalid" }, a))
        .status,
      400,
    );
    assert.equal(
      (await call({ action: "save", q: 1, on: true }, a)).status,
      400,
    );
    assert.equal((await call({ action: "hint", q: 1 }, a)).status, 400);
    assert.deepEqual(state.extra, []);
    const img =
      "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    state = await (
      await call({ action: "send", kind: "gif", text: img }, a)
    ).json();
    const address = state.chat.at(-1).text;
    assert.match(address, /^\/api\/room\?gif=/);
    const gif = await call(null, b, address.slice(address.indexOf("?")));
    assert.equal(gif.headers.get("content-type"), "image/gif");
    assert.equal(
      (await gif.arrayBuffer()).byteLength,
      Buffer.from(img.split(",")[1], "base64").length,
    );
    assert.equal(
      (await call(null, "", address.slice(address.indexOf("?")))).status,
      401,
    );
    let args = {
      action: "generate",
      subject: "maths",
      topic: "Real numbers",
      revision: state.deck.revision,
    };
    assert.equal((await call(args)).status, 401);
    assert.equal((await call(args, a)).status, 503);
    process.env.GEMINI_API_KEY = "test-only";
    assert.equal((await call({ ...args, seat: 0 }, b)).status, 403);
    const extracted = await (await call(args, a)).json();
    assert.equal(extracted.extra.length, 1);
    const newId = extracted.deck.q;
    assert.ok(newId >= 1000000);
    assert.equal(extracted.deck.ends, 0);
    assert.equal(extracted.extra[0].i, newId);
    assert.equal((await (await call(null, b)).json()).deck.q, newId);
    assert.equal((await call(args, a)).status, 409);
    args.revision = extracted.deck.revision;
    assert.equal((await call(args, a)).status, 409);
    assert.equal(
      (await call({ action: "save", q: newId, on: true }, a)).status,
      200,
    );
    delete process.env.GEMINI_API_KEY;
    assert.deepEqual((await (await call(null, a)).json()).saved, [newId]);
    assert.deepEqual((await (await call(null, b)).json()).saved, []);
    assert.ok(
      (await (await call({ action: "hint", q: newId }, a)).json()).hint,
    );
    assert.equal(
      (
        await call(
          { action: "deck", q: newId, duration: 60, run: true, seat: 0 },
          b,
        )
      ).status,
      403,
    );
    await call(
      {
        action: "deck",
        q: newId,
        topic: "Real numbers",
        duration: 60,
        run: true,
      },
      a,
    );
    assert.ok(
      (await (await call(null, b)).json()).deck.ends > Date.now() + 50000,
    );
    for (let i = 0; i < 8; i++) await call({ action: "login", key: "01" });
    assert.equal((await call({ action: "login", key: "11" })).status, 429);
    assert.match(
      (await call({ action: "logout" }, a)).headers.get("set-cookie"),
      /Max-Age=0/,
    );
  } finally {
    for (const k of [
      "DATABASE_URL",
      "SESSION_SECRET",
      "GEMINI_API_KEY",
      "DEMO_REQUIRE_LOGIN",
      "ENABLE_DEMO_GEMINI",
    ]) {
      if (orig[k] === undefined) delete process.env[k];
      else process.env[k] = orig[k];
    }
    await db.close();
  }
});

test('preview requires a valid session; production never falls back on database failure', async () => {
  const db = new PGlite(), env = process.env.DATABASE_URL;
  const req = (body) => new Request('https://example.test/api/room', body ? {method:'POST',body:JSON.stringify(body)} : {});
  try {
    delete process.env.DATABASE_URL;
    const preview = createRoomHandler(undefined, undefined, adapter(db));
    for (const action of [undefined,'send','generate','deck','save','hint']) {
      const r = await preview(req(action && {action}));
      assert.equal(r.status,401);
      assert.deepEqual(await r.json(),{locked:true});
    }
    const login = await preview(req({action:'login',key:'24'}));
    assert.equal(login.status,200);
    const request = req(); request.headers.set('cookie',login.headers.get('set-cookie').split(';')[0]);
    const state = await (await preview(request)).json();
    assert.equal(state.preview,true); assert.equal(state.seat,1);
    process.env.DATABASE_URL = 'postgresql://test:test@localhost/test';
    const unavailable = createRoomHandler(()=>{throw new Error('unreachable')}, undefined, adapter(db));
    assert.equal((await unavailable(request)).status,503);
  } finally {
    if(env===undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL=env;
    await db.close();
  }
});
