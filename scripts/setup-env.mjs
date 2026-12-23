// Run on the owner's machine. Secrets never travel through command arguments or logs.
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

const target = new URL('../.env', import.meta.url);
async function main() {
  if (!process.stdin.isTTY) throw Error('Run npm run setup:env in an interactive terminal.');
  // Do not even ask for secrets when the destination exists.
  try { await readFile(target); throw Error('An .env file already exists. Edit it privately; it was not overwritten.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const config = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
  const hidden = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const rl = createInterface({ input: process.stdin, output: hidden, terminal: true, historySize: 0 });
  async function secret(label) {
    process.stdout.write(`${label} (input hidden): `);
    try { return (await rl.question('')).trim(); } finally { process.stdout.write('\n'); }
  }
  try {
    const db = await secret('Paste the raw Neon connection URI');
    let valid = false;
    try { const u = new URL(db); valid = ['postgres:', 'postgresql:'].includes(u.protocol) && !!u.hostname && !!u.password; } catch {}
    if (!valid || /[\s"'#`<>\[\]]|mailto:/i.test(db)) throw Error('Use the raw connection string from Neon, not a Markdown link. URL-encode special characters in the password.');
    const key = await secret('Paste the Gemini API key');
    if (!/^[\w.\-]+$/.test(key)) throw Error('Enter the raw API key without spaces or quotes.');
    const values = {DATABASE_URL: db, GEMINI_API_KEY: key, SESSION_SECRET: randomBytes(32).toString('hex')};
    const text = config.replace(/^(?:# )?(DATABASE_URL|GEMINI_API_KEY|SESSION_SECRET)=$/gm, (_, k) => `${k}=${values[k]}`);
    await writeFile(target, text, {mode: 0o600, flag: 'wx'});
    console.log('Created a private .env containing all app variables. Do not upload it to GitHub or share it in a ZIP.');
  } finally { rl.close(); }
}
main().catch(e=>{console.error(e.code === 'EEXIST' ? 'The existing .env was not overwritten.' : e.message); process.exitCode=1;});
