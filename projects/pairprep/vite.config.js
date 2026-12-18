import { defineConfig } from "vite";
import room, { createRoomHandler } from "../../netlify/functions/room.mjs";
// Mount the same cookie/session handler as Netlify. Vite itself does not expose secrets.
async function mount(server) {
  let handler = room;
  if (!process.env.DATABASE_URL) {
    const [{ PGlite }, { adapter }] = await Promise.all([
      import("@electric-sql/pglite"),
      import("./preview-sql.mjs"),
    ]);
    const db = new PGlite();
    handler = createRoomHandler(undefined, undefined, adapter(db));
    server.httpServer?.once("close", () => db.close());
  }
  server.middlewares.use("/api/room", async (req, res) => {
    try {
      const url = new URL(
        "/api/room" +
          (req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : ""),
        `http://${req.headers.host}`,
      );
      const parts = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1000000) {
          res.writeHead(413).end();
          return;
        }
        parts.push(chunk);
      }
      const headers = new Headers(req.headers);
      const result = await handler(
        new Request(url, {
          method: req.method,
          headers,
          ...(req.method === "POST" ? { body: Buffer.concat(parts) } : {}),
        }),
        { ip: req.socket.remoteAddress },
      );
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      res
        .writeHead(503, { "content-type": "application/json" })
        .end(JSON.stringify({ error: "Room service unavailable." }));
    }
  });
}
export default defineConfig({
  plugins: [
    {
      name: "pairprep-room-api",
      configureServer: mount,
      configurePreviewServer: mount,
    },
  ],
  server: {
    allowedHosts: true,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/netlify/**"],
    },
  },
  preview: { allowedHosts: true },
});
