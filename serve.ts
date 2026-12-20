// Tiny local server for play-testing Meridian Mail in a desktop browser.
// Serves game/ as the site root on http://localhost:8080 — the same shape
// the grader's static hosting uses, so what plays here plays there.
// Node 22 standard library only; stop it with Ctrl+C.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const gameRoot = join(fileURLToPath(new URL(".", import.meta.url)), "game");
const port = Number(process.env.PORT ?? 8080);

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const wanted = url.pathname === "/" ? "/index.html" : url.pathname;
    // Keep every request inside game/: normalise, then refuse escapes.
    const filePath = normalize(join(gameRoot, wanted));
    if (!filePath.startsWith(gameRoot)) {
      res.writeHead(403).end("outside the valley");
      return;
    }
    const body = await readFile(filePath);
    res.writeHead(200, { "content-type": mime[extname(filePath)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("no such page in Lumenbruck");
  }
});

server.listen(port, () => {
  console.log(`Meridian Mail at http://localhost:${port}  (Ctrl+C to land)`);
});
