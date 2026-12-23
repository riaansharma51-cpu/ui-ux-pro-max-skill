# Publish your PairPrep room

**[Deploy PairPrep on Netlify](https://app.netlify.com/start/deploy?repository=https://github.com/riaansharma51-cpu/ui-ux-pro-max-skill&branch=arena%2F6afcd85e-ui-ux-pro-max-skill)** — authorize the deploy and enter the two private values (Neon connection URI and Gemini API key) directly in Netlify. No terminal or local `.env` is required for this route. Use newly rotated credentials. Build command, publish folder, Functions and API routing are preconfigured. On first use, the server creates its tables and a random session-signing key in your dedicated Neon database. Restrict access to that database, including backups. An explicit `SESSION_SECRET` of at least 32 characters overrides the stored key.

### ZIP / manual alternative

This is the full application, not a static site upload. Unzip the archive into a new folder and work in the folder containing `netlify.toml` and `package.json`. It includes the source, a built frontend, the room API, assets, licences, tests and locked npm dependencies. Do **not** upload the ZIP or just `dist` to Netlify Drop: the login, chat and shared deck require the included Netlify Function.

1. Install Node.js 22.12+ and unzip the entire archive. For an immediate local launch, run `npm start` in the extracted folder. It installs the locked dependencies and opens the included build. Without keys this runs a temporary two-seat preview, not a Neon room. To use your own services locally, run `npm run setup:env` before `npm start`. The setup prompts privately for a raw Neon URI and Gemini key, generates a random session secret and includes every app variable from `.env.example`. Restart after changing `.env`. Keep `.env` on your machine only.
2. Create a Netlify project (or use an existing one). In its **Environment variables**, set these **server-side**, with Functions access for Production. Do not put them in client code, a public repository, or a `VITE_` variable.

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | The SSL connection string for your Neon Postgres database. Use a dedicated database or schema; the role needs permission to create tables and read/write rows. |
   | `SESSION_SECRET` | Optional override. If supplied, use a private random value of at least 32 characters. `openssl rand -hex 32` generates one. Keep it stable between deployments. |
   | `GEMINI_API_KEY` | A server-side Gemini key for new questions. Without it, login and chat still work but question generation is disabled. |

   Use fresh credentials if previous ones were shared in chat. `.env.example` contains names only; the ZIP contains no live credentials or chat history.

3. From the extracted folder, connect to that same Netlify project and deploy:

   ```sh
   npx netlify-cli login
   npx netlify-cli link
   npm run publish:netlify
   ```

   Alternatively, put the extracted files in a Git repository and import it into Netlify. Keep the base directory empty: `netlify.toml` specifies the build, publish directory, function bundling and `/api/room` rewrite. Redeploy after changing environment variables.

4. Open the deployed URL in two independent browser profiles or devices. Sign in with `11` (deck host) and `24` (study partner). Send a message from each; the other seat should see it on the next poll (about three seconds). Reload both pages to verify history. For a database-side check, run `SELECT count(*) FROM pairprep_chat;` in the Neon SQL Editor before and after sending a test message.

**Storage:** Every successfully sent room message is inserted into `pairprep_chat` in Neon with its sender and server timestamp. Uploaded GIFs are stored as data; linked media and bundled assets are stored as references. The production API requires Neon; it does not silently fall back to browser storage. The Vite preview without Neon is temporary and does not migrate old messages into your production database. This stores in-app room chat, not conversations with Arena.

**Access:** These two-digit codes are convenience logins, not strong passwords. Keep access restricted and set Gemini spending limits before sharing a public URL.
