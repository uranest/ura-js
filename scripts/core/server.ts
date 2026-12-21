import http from "node:http";
import {
  createReadStream,
  existsSync,
  readFileSync,
  readdirSync,
  copyFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { extname, dirname, join, normalize } from "node:path";
import {
  output,
  source,
  contentDir,
  toOutKey,
  entryFile,
  outEntry,
} from "./paths.ts";
import { config } from "./config.ts";
import { updateRoutes } from "./routes.ts";
import { handleCopy } from "./pipeline.ts";
import { handleTailwind } from "./styles.ts";
import { renderDocument } from "./ssr.ts";
import { ura } from "./logger.ts";

export const SSE_PATH = "/__ura/reload";
const MIME = JSON.parse(
  readFileSync(join(contentDir, "mime.json"), "utf8"),
) as Record<string, string>;

export const served = new Set<string>();

export function seedIndex(dir: string = output) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) seedIndex(full);
    else served.add(toOutKey(full));
  }
}

export function syncEntry() {
  mkdirSync(dirname(outEntry), { recursive: true });
  copyFileSync(entryFile, outEntry);
  served.add(toOutKey(outEntry));
}

async function rebuildDevOut() {
  if (existsSync(output))
    for (const sub of readdirSync(output))
      rmSync(join(output, sub), { recursive: true, force: true });
  if (config.dirRouting === "enable") updateRoutes();
  await handleCopy(source);
  if (config.dirRouting === "enable") syncEntry();
  await handleTailwind();
  served.clear();
  seedIndex();
}

function urlPath(url: string) {
  let p = normalize(decodeURIComponent(url.split("?")[0])).replace(/\\/g, "/");
  return "/" + p.replace(/^(\.\.\/?)+/, "").replace(/^\/+/, "");
}

function resolveFile(url: string): string | null {
  const p = urlPath(url);

  let key: string | null = null;
  if (served.has(p)) key = p;
  else {
    const ext = extname(p);
    if (
      [".jsx", ".tsx", ".ts"].includes(ext) &&
      served.has(p.slice(0, -ext.length) + ".js")
    ) {
      key = p.slice(0, -ext.length) + ".js";
    } else if (!ext && served.has(p + ".js")) key = p + ".js";
  }
  if (!key) return null;

  const abs = join(output, key);
  return abs.startsWith(output) ? abs : null;
}

function isDocument(url: string) {
  const p = urlPath(url);
  if (p === "/" || p === "/index.html") return true;
  const ext = extname(p);
  return !ext;
}

const clients = new Set<http.ServerResponse>();

export function broadcast(payload: Record<string, unknown>) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    try {
      client.write(data);
    } catch {
      clients.delete(client);
    }
  }
}

setInterval(() => {
  for (const client of clients) {
    try {
      client.write(":ping\n\n");
    } catch {
      clients.delete(client);
    }
  }
}, 30_000).unref();

function handleSSE(req: http.IncomingMessage, res: http.ServerResponse) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.write(":\n\n");
  clients.add(res);
  req.on("close", () => clients.delete(res));
}

function sendFile(res: http.ServerResponse, file: string) {
  res.writeHead(200, {
    "Content-Type": MIME[extname(file)] ?? "application/octet-stream",
    "Cache-Control": "no-store, must-revalidate",
  });
  const stream = createReadStream(file);
  stream.on("error", () => {
    res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
}

let httpServer: http.Server | null = null;

export function createServer(port: number) {
  const server = http.createServer((req, res) => {
    if (req.url === SSE_PATH) return handleSSE(req, res);
    const url = req.url ?? "/";
    if (urlPath(url).startsWith("/__ura/")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const file = resolveFile(url);
    if (file && existsSync(file) && urlPath(url) !== "/" && urlPath(url) !== "/index.html") {
      sendFile(res, file);
      return;
    }
    if (isDocument(url)) {
      void renderDocument(url)
        .then((html) => {
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, must-revalidate",
          });
          res.end(html);
        })
        .catch((error) => {
          ura.error("ssr:", (error as Error).message);
          const fallback = join(output, "index.html");
          if (existsSync(fallback)) sendFile(res, fallback);
          else {
            res.writeHead(500);
            res.end("SSR failed");
          }
        });
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    server.close();
    if (err.code === "EADDRINUSE") {
      ura.warn(`port ${port} in use, trying ${port + 1}`);
      createServer(port + 1);
    } else ura.error("server:", err.message);
  });

  server.listen(port, () => {
    httpServer = server;
    ura.print(
      `\x1b[1m\x1b[32m\n  UraJS dev server\n  → http://localhost:${port}\n\x1b[0m`,
    );
  });
}

export function closeServer() {
  httpServer?.close();
}

export { rebuildDevOut };
