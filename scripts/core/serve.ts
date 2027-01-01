import http from "node:http";
import { spawn, type ChildProcess } from "node:child_process";
import { createReadStream, watch as fsWatch, type FSWatcher } from "node:fs";
import { extname, normalize } from "node:path";
import { at, copy, emptyDir, exists, read, walkFiles } from "./files.ts";
import {
  contentDir,
  entryFile,
  outEntry,
  output,
  root,
  source,
  toOutKey,
  ura,
} from "./env.ts";
import { config } from "./config.ts";
import { handleCopy, handleTailwind, pruneClientOut } from "./compile.ts";
import { renderDocument, updateRoutes, writeShell } from "./app.ts";

// --- server.ts ---
export const SSE_PATH = "/__ura/reload";
const MIME = JSON.parse(read(contentDir, "mime.json")) as Record<string, string>;

export function mimeType(file: string) {
  return MIME[extname(file)] ?? "application/octet-stream";
}

export const served = new Set<string>();

export function seedIndex(dir: string = output) {
  for (const file of walkFiles(dir)) served.add(toOutKey(file));
}

export function syncEntry() {
  copy(entryFile, outEntry);
  served.add(toOutKey(outEntry));
}

async function rebuildDevOut() {
  emptyDir(output);
  if (config.dirRouting === "enable") updateRoutes();
  await handleCopy(source);
  writeShell("dev");
  pruneClientOut();
  if (config.dirRouting === "enable") {
    updateRoutes();
    syncEntry();
  }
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
    else if (!ext && served.has(p + "/index.js")) key = p + "/index.js";
  }
  if (!key) return null;

  const abs = at(output, key);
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
    "Content-Type": mimeType(file),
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
    const url = req.url ?? "/";
    if (urlPath(url) === SSE_PATH) return handleSSE(req, res);
    if (urlPath(url).startsWith("/__ura/")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const file = resolveFile(url);
    if (file && exists(file) && urlPath(url) !== "/" && urlPath(url) !== "/index.html") {
      sendFile(res, file);
      return;
    }
    if (isDocument(url)) {
      void renderDocument(url, "dev")
        .then((html) => {
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store, must-revalidate",
          });
          res.end(html);
        })
        .catch((error) => {
          ura.error("ssr:", (error as Error).message);
          const fallback = at(output, "index.html");
          if (exists(fallback)) sendFile(res, fallback);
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

// --- watcher.ts ---
const ignoredName = (name: string) =>
  name.startsWith(".") || name.endsWith("~");

export interface Watcher {
  ignoreNext: (abs: string) => void;
  close: () => void;
}

export function createWatcher(
  dir: string,
  onBatch: (paths: string[]) => void,
): Watcher {
  const pending = new Set<string>();
  const skip = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let watcher: FSWatcher | null = null;

  try {
    watcher = fsWatch(dir, { recursive: true }, (_event, filename) => {
      if (!filename) return;
      const name = filename.toString();
      if (ignoredName(name.split(/[/\\]/).pop() ?? "")) return;
      const abs = at(dir, name);
      if (skip.has(abs)) {
        skip.delete(abs);
        return;
      }
      pending.add(abs);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const batch = [...pending];
        pending.clear();
        onBatch(batch);
      }, 80);
    });
  } catch (err) {
    ura.error("watch unsupported here:", (err as Error).message);
  }

  return {
    ignoreNext: (abs: string) => skip.add(abs),
    close: () => watcher?.close(),
  };
}

// --- typecheck.ts ---
export function startTypecheck(): ChildProcess | null {
  const bin = at(root, "node_modules", ".bin", "tsc");
  if (!exists(bin)) return null;

  const child = spawn(
    bin,
    ["--noEmit", "--watch", "--preserveWatchOutput", "--pretty"],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const forward = (buf: Buffer) => {
    const text = buf.toString().trim();
    if (text)
      ura.print(
        "\x1b[35m[tsc]\x1b[0m " +
          text.replace(/\n/g, "\n\x1b[35m[tsc]\x1b[0m "),
      );
  };
  child.stdout?.on("data", forward);
  child.stderr?.on("data", forward);
  return child;
}
