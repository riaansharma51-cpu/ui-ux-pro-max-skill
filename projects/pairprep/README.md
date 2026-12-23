# PairPrep — a private study room for two

PairPrep combines two-person chat with on-demand Gemini practice for Class 10 English, Social Science, Science, Mathematics (Standard) and Artificial Intelligence. **There is no bundled question bank.** A new deck is empty. Choose a subject, optionally select a topic, and click **Generate question**. Choosing a subject, loading the page, or polling the room never calls Gemini. **Next question** explicitly requests another original. These are practice questions, not verified past-paper questions.

The server validates the returned card and checks for duplicate text. Failures leave the existing deck untouched; there is no canned or offline question fallback. Previously generated cards may be revisited in **Your questions** without making a model call. Both live seats share the active question and timer. Old starter-card IDs and previously extracted cards are no longer served. Existing chat is preserved.

**Two simultaneous accounts:** code `11` is the deck host; code `24` is the study partner. Sign in on separate devices or browser profiles (tabs in one profile share a session). Both can chat, use hints and save cards privately. Only the host can generate, display a library question, navigate the deck or change the shared timer. The server enforces the role from the signed session. The expand button changes only your own layout. Two-digit codes are a convenience gate, not strong protection; restrict site access before enabling paid AI.

## Try it now

From the **repository root**, with Node 22:

```sh
npm ci
npm run dev
```

Without Neon, Vite uses an in-memory PostgreSQL preview shared by both devices on the same preview URL. The preview starts empty; both accounts must sign in, and restarting the preview clears its data. Production uses Neon and does not fall back to ephemeral storage.

```sh
npm test       # Tests the room handler and its actual SQL using embedded PostgreSQL
npm run build  # Static production output: projects/pairprep/dist
```

For a production-like local run with secrets, copy the root `.env.example` to `.env` (ignored by Git), fill it in, and run `npx netlify-cli dev` at the repository root. Use the Netlify Dev URL, not the underlying Vite port.

## Publish on Netlify

**[Deploy PairPrep on Netlify](https://app.netlify.com/start/deploy?repository=https://github.com/riaansharma51-cpu/ui-ux-pro-max-skill&branch=arena%2F6afcd85e-ui-ux-pro-max-skill)** — authorize the deploy and enter the two private values (Neon connection URI and Gemini API key) directly in Netlify. No terminal or local `.env` is required for this route. Use newly rotated credentials. Build command, publish folder, Functions and API routing are preconfigured. On first use, the server creates its tables and a random session-signing key in your dedicated Neon database. Restrict access to that database, including backups. An explicit `SESSION_SECRET` of at least 32 characters overrides the stored key.

1. Import this repository into Netlify and choose the branch containing PairPrep. Leave **base directory empty**. The checked-in `netlify.toml` sets the build command, publish path, API route and Functions directory. Use a Git-connected build, not drag-and-drop static hosting.
2. Create a Neon PostgreSQL database. Copy its **connection string** with SSL enabled, not a Neon management API key. Give the database role permission to create tables and read/write their rows; a dedicated database/schema is preferable.
3. Under **Site configuration → Environment variables**, add the variables below with **Functions** access for the intended deploy context. Use a separate test database for preview deployments if you enable previews. Do not share live database credentials with untrusted preview code.
4. Deploy or redeploy after changing variables. PairPrep creates its tables at service initialisation. Open the deployed site on two devices and unlock one seat per device. Send a message from each, change the question and start a timer. Both devices should receive the changes within the three-second polling interval.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string. Required on Netlify. |
| `ENABLE_DEMO_GEMINI` | Optional explicit opt-in (`true`) for generation without Neon. Requires `GEMINI_API_KEY`. Paid preview generation is limited to the signed-in host. Use on a trusted preview only. The demo limit is 30 requests/hour **per server instance**, not a distributed billing cap. Never expose keys in `VITE_` variables. |
| `SESSION_SECRET` | Optional override for the per-database key; generate with `openssl rand -hex 32`. Signs sessions independently of either two-digit code. The local preview uses an ephemeral signing secret. |
| `SEAT_ONE_NAME`, `SEAT_TWO_NAME` | Optional names; defaults to Arjun and Mira. |
| `GEMINI_API_KEY` | Required for creating questions and live AI assist. Use a rotated server-side API key from the Gemini project you want charged. Without it, no new questions are available. |
| `GEMINI_MODEL` | Optional model identifier; defaults to `gemini-3.5-flash`. |
| `GEMINI_FALLBACK_MODEL` | Backup identifier; defaults to `gemini-3.1-flash-lite`. If both models are unavailable, study assist may show the hint originally generated with the card; question generation fails without substituting a card. |

If values have been pasted into chat, rotate the Neon role password and revoke/reissue the Gemini key. Use the raw replacement connection URI from Neon (not a formatted Markdown or mailto link).

**Never put secrets in chat, Git, client code, or `VITE_` variables.** There is no public sign-up, room discovery or third account. Knowledge of a seat code grants access to that identity, not a device-locked login. Sessions use signed, HttpOnly, SameSite cookies with a seven-day lifetime and Secure transport on HTTPS. Lock your seat in Room details on a shared device. Rotate `SESSION_SECRET` and redeploy to invalidate all old sessions. Remove the obsolete `SEAT_ONE_KEY` and `SEAT_TWO_KEY` variables.

## Features and storage

- Emoji search, categories and skin tones use an on-demand native emoji picker. Individual glyph rendering follows the device’s emoji support.
- Send 18 study stickers or insert their custom inline emotes alongside Unicode emoji. Only known sticker IDs are accepted by the server.
- Send one of 24 bundled animated GIFs, search Wikimedia Commons, paste an HTTPS direct image URL or upload a GIF up to 600 KB. Internet search is explicit, needs no API key, and depends on Commons availability. The picker links to each result’s source/licence. Remote images still load from their source; shared external links are references, not archived downloads.
- `pairprep_chat`: text/emoji messages, sticker IDs, GIF URLs or uploaded GIF data, sender and server timestamp. Uploaded GIFs are served through the authenticated API. History is paginated, 40 messages at a time.
- `pairprep_deck`: current shared question, topic scope, duration (5 seconds–60 minutes), and an absolute expiry time so refreshing does not reset the clock. Expiry hides the card; only the host can restart or move on. This is a study timer, not secure exam proctoring.
- `pairprep_generated`: Gemini originals with a unique text fingerprint. `pairprep_limit` stores fixed-window request counters.
- `pairprep_saved`: each seat’s bookmarked questions. No static question content is bundled.
- A configured but unreachable database produces an error, not a silent switch to browser-only storage. Messages are private to the room, **not end-to-end encrypted**.

## How the repository’s skill informed the design

The skill is a local, searchable **design reference**, not an app framework or backend. The broad design-system query suggested a landing-page pattern, which does not fit a private conversation. The targeted `glassmorphism` style result was a better match: translucent warm panels, softened borders, background blur and contained depth over an illustrated landscape. The implementation borrows the skill’s legibility, responsive layout, keyboard focus and reduced-motion guidance. Incoming and outgoing messages remain visually distinct without relying on colour alone.

Avatars: Notionists by Zoish via DiceBear, CC0. Typeface assets are self-hosted from Fontsource (DM Sans and Outfit); interface icons are Lucide. The landscape and study-cat illustration are generated assets.

Study artwork: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), MIT. The original licence is included at `public/stickers/LICENSE.txt`. Selected designs have been resized and animated for the local media pack.

### Topic coverage

The shared catalogue in `src/syllabus.js` follows the [2026–27 CBSE curriculum](https://cbseacademic.nic.in/curriculum_2027.html) for Mathematics Standard (041), English Language & Literature (184), Social Science (087), Science (086) and Artificial Intelligence (417). Each subject has a direct official syllabus link in the topic browser. The list includes chapter-level practice and narrower topics, literary texts, applicable map skills, lab work and project scopes. Practical, formative and project entries are for study, not a claim that they are written board-exam questions. The picker and the Gemini validation code use the same topic catalogue. Browsing or choosing a topic never generates a question by itself.

### Installed GIF packs

The chat GIF picker includes **Love notes** (six affectionate reactions), **Better together** (six couple-themed loops), and the original **Study club** pack. Search matches across packs; sending a bundled GIF needs no third-party API. The love and couple loops use adapted [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) artwork under the MIT licence (`public/packs/LICENSE.txt`). Bundled GIFs show a still frame in the picker and in chat when reduced motion is enabled.

### Interaction design credits

Primary buttons use **StarBorder** from [your React Bits fork, pinned revision](https://github.com/riaansharma51-cpu/react-bits/tree/957dd1c336252fd04179a8b912cb6ddb2b8fd17b/src/content/Animations/StarBorder). PairPrep adapts its canvas margin, disabled state, and live reduced-motion handling. The [upstream licence](public/licenses/react-bits.txt) is included in the published app. No React Bits CDN or additional animation runtime is needed.
