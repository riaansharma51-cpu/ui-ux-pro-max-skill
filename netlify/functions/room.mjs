import { neon } from "@neondatabase/serverless";
import {
  createHmac,
  timingSafeEqual,
  createHash,
  randomBytes,
} from "node:crypto";

import { studyAssist } from "../lib/study-assist.mjs";
import media from "../../projects/pairprep/src/media.json" with { type: "json" };
import { generateQuestion, fingerprint, validScope } from "../lib/generate.mjs";
const firstDynamic = 200000000;
const stickerIds = new Set(media.stickers.map((s) => s.id));
const gifPaths = new Set(media.gifs.map(([id]) => "/" + id + ".gif"));
const equal = (a, b) =>
  timingSafeEqual(
    createHash("sha256").update(a).digest(),
    createHash("sha256").update(b).digest(),
  );
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
export function createRoomHandler(
  connect = neon,
  generate = generateQuestion,
  previewSql = null,
) {
  let setup;

  const tempSecret = randomBytes(32).toString("hex");
  return async function handler(req, context = {}) {
    const { DATABASE_URL, GEMINI_API_KEY } = process.env;
    const names = [
      process.env.SEAT_ONE_NAME || "Arjun",
      process.env.SEAT_TWO_NAME || "Mira",
    ];
    const token = (req.headers.get("cookie") || "").match(
        /(?:^|; )pairprep=([01])\.(\d+)\.([a-f0-9]{64})(?:;|$)/,
      );
    // Opening the sign-in form must not depend on a Neon cold start.
    if (req.method === "GET" && (!token || +token[2] <= Date.now()))
      return json({ locked: true }, 401);
    const preview = !DATABASE_URL && !!previewSql;
    if (!DATABASE_URL && !preview)
      return json(
        { error: "Room setup required: configure DATABASE_URL." },
        503,
      );
    const modelKey =
      !preview || process.env.ENABLE_DEMO_GEMINI === "true"
        ? GEMINI_API_KEY
        : undefined;
    let secret = process.env.SESSION_SECRET ?? (preview ? tempSecret : undefined);
    if (secret !== undefined && secret.length < 32)
      return json(
        {
          error:
            "Room setup required: set a random SESSION_SECRET of at least 32 characters.",
        },
        503,
      );
    const sign = (s, t) =>
      createHmac("sha256", secret)
        .update("pairprep:v2:" + s + ":" + t)
        .digest("hex");
    try {
      const url = new URL(req.url);
      if (!["GET", "POST"].includes(req.method))
        return json({ error: "Method not allowed" }, 405);
      if (
        req.method === "POST" &&
        req.headers.get("origin") &&
        new URL(req.headers.get("origin")).host !== url.host
      )
        return json({ error: "Origin not allowed" }, 403);
      const cookieFlags = url.hostname.endsWith(".e2b.app")
        ? "Secure; SameSite=None; Partitioned"
        : (url.protocol === "https:" ? "Secure; " : "") + "SameSite=Strict";
      const body = req.method === "POST" ? await req.json() : {};
      let sql = previewSql;
      if (DATABASE_URL) {
        try {
          const uri = new URL(DATABASE_URL);
          if (!["postgres:", "postgresql:"].includes(uri.protocol) || !uri.hostname || !uri.password || /\s|mailto:|[\[\]]/i.test(DATABASE_URL)) throw Error();
          sql = connect(DATABASE_URL);
        } catch {
          return json({error: "Database setup: set DATABASE_URL to the raw Neon connection URI, not a Markdown link or DATABASE_URL= assignment. Redeploy after saving."},503);
        }
      }
      {
        setup ??= sql
          .transaction([
            sql`CREATE TABLE IF NOT EXISTS pairprep_chat(id bigserial PRIMARY KEY, seat int NOT NULL CHECK(seat IN (0,1)), kind text NOT NULL, body text NOT NULL, created timestamptz DEFAULT now())`,
            sql`CREATE TABLE IF NOT EXISTS pairprep_deck(id int PRIMARY KEY, q int NOT NULL DEFAULT 0, duration int NOT NULL DEFAULT 120, ends bigint NOT NULL DEFAULT 0)`,
            sql`ALTER TABLE pairprep_deck ADD COLUMN IF NOT EXISTS topic text NOT NULL DEFAULT ''`,
            sql`ALTER TABLE pairprep_deck ADD COLUMN IF NOT EXISTS revision int NOT NULL DEFAULT 0`,
            sql`CREATE TABLE IF NOT EXISTS pairprep_limit(bucket text PRIMARY KEY, until_at bigint NOT NULL,hits int NOT NULL)`,
            sql`CREATE TABLE IF NOT EXISTS pairprep_generated(id serial PRIMARY KEY, card jsonb NOT NULL, fingerprint text UNIQUE NOT NULL)`,
            sql`INSERT INTO pairprep_deck(id) VALUES(1) ON CONFLICT DO NOTHING`,
            sql`CREATE TABLE IF NOT EXISTS pairprep_saved(seat int, q int, PRIMARY KEY(seat,q))`,
            // Only needed for installs without an explicit SESSION_SECRET. One row
            // per room DB, shared by all cold starts. Never included in API data.
            ...(!secret ? [
              sql`CREATE TABLE IF NOT EXISTS pairprep_private_session(id int PRIMARY KEY CHECK(id=1), signing_key text NOT NULL)`,
              sql`INSERT INTO pairprep_private_session(id,signing_key) VALUES(1,${tempSecret}) ON CONFLICT(id) DO NOTHING`,
              sql`SELECT signing_key FROM pairprep_private_session WHERE id=1`,
            ] : []),
          ])
          .catch((e) => {
            setup = null;
            throw e;
          });
        const initialized = await setup;
        secret ??= initialized.at(-1)?.[0]?.signing_key;
        if (typeof secret !== "string" || secret.length < 32) throw new Error("Room session setup failed");
      }
      async function limited(bucket, max, window) {
        const now = Date.now(),
          until = now + window;
        const [row] =
          await sql`INSERT INTO pairprep_limit VALUES(${bucket},${until},1) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN pairprep_limit.until_at<=${now} THEN 1 ELSE pairprep_limit.hits+1 END,until_at=CASE WHEN pairprep_limit.until_at<=${now} THEN ${until} ELSE pairprep_limit.until_at END RETURNING hits`;
        return row.hits > max;
      }
      if (body.action === "login") {
        const bucket =
          "login:" +
          createHmac("sha256", secret)
            .update(context.ip || "local")
            .digest("hex")
            .slice(0, 3);
        if (await limited(bucket, 8, 15 * 60000))
          return json(
            { error: "Too many attempts. Try again in 15 minutes." },
            429,
          );
        const seat = ["11", "24"].findIndex(
          (k) => typeof body.key === "string" && equal(k, body.key),
        );
        if (seat < 0)
          return json({ error: "That code does not match either seat." }, 401);
        const until = Date.now() + 7 * 86400000;
        return json({ ok: true }, 200, {
          "Set-Cookie": `pairprep=${seat}.${until}.${sign(seat, until)}; Path=/; HttpOnly; ${cookieFlags}; Max-Age=604800`,
        });
      }
      if (
        !token ||
        +token[2] <= Date.now() ||
        !equal(token[3], sign(+token[1], token[2]))
      )
        return json({ locked: true }, 401);
      const seat = +token[1];
      if (seat !== 0 && ["generate", "deck"].includes(body.action))
        return json(
          { error: "Only the host can change the shared question or timer." },
          403,
        );
      if (body.action === "logout")
        return json({ ok: true }, 200, {
          "Set-Cookie": `pairprep=; Path=/; HttpOnly; ${cookieFlags}; Max-Age=0`,
        });
      const getCard = async (id) => {
        if (!Number.isInteger(id)) return null;
        if (id < firstDynamic) return null;
        const [r] =
          await sql`SELECT card FROM pairprep_generated WHERE id=${id - firstDynamic}`;
        return r?.card;
      };
      if (body.action === "generate") {
        if (
          !validScope(body.subject, body.topic) ||
          !Number.isInteger(body.revision)
        )
          return json({ error: "Choose a valid subject and topic." }, 400);
        if (!modelKey)
          return json(
            {
              error:
                "Gemini is not connected. Set GEMINI_API_KEY in Netlify to generate a new question.",
            },
            503,
          );
        const [state] =
          await sql`SELECT revision FROM pairprep_deck WHERE id=1`;
        if (state.revision !== body.revision)
          return json(
            {
              error:
                "Your partner changed the deck. Try again from the updated card.",
            },
            409,
          );
        if (await limited("generate", 30, 3600000))
          return json(
            {
              error:
                "The room has reached its hourly generation limit. Use the library or try again later.",
            },
            429,
          );
        const past =
          await sql`SELECT card FROM pairprep_generated WHERE card->>'subject'=${body.subject} ORDER BY id`;
        let card;
        try {
          card = await generate({
            subject: body.subject,
            topic: body.topic,
            seen: past.map((r) => r.card),
            key: modelKey,
          });
        } catch {
          return json(
            {
              error:
                "Gemini could not create a fresh question. Check the connection or try again.",
            },
            503,
          );
        }
        const changed =
          await sql`WITH added AS (INSERT INTO pairprep_generated(card,fingerprint) VALUES(${JSON.stringify(card)}::jsonb,${fingerprint(card.text)}) ON CONFLICT DO NOTHING RETURNING id) UPDATE pairprep_deck SET q=added.id+${firstDynamic}::int,topic=${body.topic},ends=0,revision=revision+1 FROM added WHERE pairprep_deck.id=1 AND revision=${body.revision} RETURNING q`;
        if (!changed.length)
          return json(
            {
              error:
                "The card was already used or the deck changed. Please try again.",
            },
            409,
          );
      }
      if (req.method === "GET" && url.searchParams.has("gif")) {
        const id = url.searchParams.get("gif");
        if (!/^\d{1,18}$/.test(id)) return json({ error: "Invalid GIF" }, 400);
        const [asset] =
          await sql`SELECT body FROM pairprep_chat WHERE id=${id} AND kind='gif' AND body LIKE 'data:image/gif;base64,%'`;
        if (!asset) return json({ error: "No such GIF" }, 404);
        return new Response(Buffer.from(asset.body.split(",")[1], "base64"), {
          headers: {
            "Content-Type": "image/gif",
            "Cache-Control": "private, max-age=300",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
      if (body.action === "send") {
        const { kind, text } = body;
        if (
          typeof text !== "string" ||
          !text.trim() ||
          !["text", "gif", "sticker"].includes(kind) ||
          text.length > (kind === "gif" ? 850000 : 3000)
        )
          return json({ error: "Invalid message." }, 400);
        if (kind === "sticker" && !stickerIds.has(text))
          return json({ error: "Unknown sticker." }, 400);
        if (kind === "gif" && text.startsWith("https:") && text.length > 2048)
          return json({ error: "GIF link is too long." }, 400);
        if (
          kind === "gif" &&
          !(
            /^https:\/\//i.test(text) ||
            /^data:image\/gif;base64,R0lGOD[\w+/=]+$/.test(text) ||
            gifPaths.has(text)
          )
        )
          return json(
            { error: "Choose a GIF or use an HTTPS image link." },
            400,
          );
        await sql`INSERT INTO pairprep_chat(seat,kind,body) VALUES(${seat},${kind},${text.trim()})`;
      }
      if (body.action === "deck") {
        const { q, duration, run, topic = "" } = body;
        const card = await getCard(q);
        if (
          !card ||
          (topic !== "" && topic !== card.topic) ||
          !Number.isInteger(duration) ||
          duration < 5 ||
          duration > 3600
        )
          return json(
            { error: "Choose a duration from 5 to 3600 seconds." },
            400,
          );
        await sql`UPDATE pairprep_deck SET revision=revision+1,q=${q},topic=${topic},duration=${duration},ends=${run ? Date.now() + duration * 1000 : 0} WHERE id=1`;
      }
      if (body.action === "save") {
        if (!(await getCard(body.q)))
          return json({ error: "Unknown question" }, 400);
        if (body.on)
          await sql`INSERT INTO pairprep_saved VALUES(${seat},${body.q}) ON CONFLICT DO NOTHING`;
        else
          await sql`DELETE FROM pairprep_saved WHERE seat=${seat} AND q=${body.q}`;
      }
      if (body.action === "hint") {
        const q = await getCard(body.q);
        if (!Number.isInteger(body.q) || !q)
          return json({ error: "Unknown question" }, 400);
        const ask = body.ask || "";
        if (typeof ask !== "string" || ask.length > 400)
          return json(
            { error: "Please keep your question under 400 characters." },
            400,
          );
        if (modelKey && (await limited("assist", 60, 3600000)))
          return json({ error: "Hourly study-assist limit reached." }, 429);
        return json(await studyAssist(q, ask, modelKey));
      }
      const before =
        Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
      const [chat, deck, saved, extra] = await sql.transaction([
        sql`SELECT id,seat,kind,CASE WHEN kind='gif' AND body LIKE 'data:image/gif;base64,%' THEN '/api/room?gif='||id ELSE body END AS text,created FROM pairprep_chat WHERE id<${before} ORDER BY id DESC LIMIT 40`,
        sql`SELECT * FROM pairprep_deck WHERE id=1`,
        sql`SELECT q FROM pairprep_saved WHERE seat=${seat}`,
        sql`SELECT id+${firstDynamic}::int AS i, card FROM pairprep_generated WHERE id IN (SELECT id FROM pairprep_generated ORDER BY id DESC LIMIT 40) OR id IN (SELECT q-${firstDynamic}::int FROM pairprep_saved WHERE seat=${seat}) OR id IN (SELECT q-${firstDynamic}::int FROM pairprep_deck) ORDER BY id`,
      ]);
      return json({
        seat,
        names,
        preview,
        canGenerate: seat === 0 && !!modelKey,
        extra: extra.map((r) => ({ ...r.card, i: r.i })),
        chat: chat.reverse(),
        deck: { ...deck[0], ends: Number(deck[0].ends) },
        saved: saved.map((x) => x.q),
      });
    } catch (e) {
      console.error("PairPrep room operation failed:", e.name, /^[A-Z0-9]{5}$/.test(e.code) ? e.code : "unclassified");
      return json(
        {
          error:
            e.code === "28P01" || e.code === "28000"
              ? "Neon rejected the database credentials. Update DATABASE_URL in Netlify and redeploy."
              : e.code === "42501"
                ? "The database role lacks permission to set up or access the room tables. Check the role in Neon."
                : "Room service unavailable. Retry sign-in. If it persists, check the Neon connection and the Netlify room function logs.",
        },
        503,
      );
    }
  };
}
export default createRoomHandler();
