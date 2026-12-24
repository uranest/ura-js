import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { register } from "node:module";
import ts from "typescript";
import { loadConfig, config } from "../core/config.ts";
import { ensureDirs, output, outEntry, root, source } from "../core/paths.ts";
import { handleCopy } from "../core/pipeline.ts";
import { updateRoutes } from "../core/routes.ts";
import { handleTailwind } from "../core/styles.ts";
import { syncEntry } from "../core/server.ts";
import { ura } from "../core/logger.ts";
import { assertSee, type TestFn, type TestPage } from "../core/test-page.ts";

const ui = process.argv.includes("--ui");
const testsDir = join(root, "tests");

function walk(dir: string, out: string[] = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(test|runtime\.test)\.(ts|js|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

async function compileApp() {
  ensureDirs();
  loadConfig();
  if (config.dirRouting === "enable") updateRoutes();
  await handleCopy(source);
  if (config.dirRouting === "enable") syncEntry();
  await handleTailwind();
}

async function loadTest(file: string): Promise<TestFn> {
  const sourceText = readFileSync(file, "utf8");
  const code = file.endsWith(".ts")
    ? ts.transpileModule(sourceText, {
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
        fileName: file,
      }).outputText
    : sourceText;
  const tmp = join(output, ".ura-test", relative(testsDir, file).replace(/\.ts$/, ".js"));
  const { mkdirSync, writeFileSync } = await import("node:fs");
  mkdirSync(join(tmp, ".."), { recursive: true });
  writeFileSync(tmp, code);
  const mod = await import(pathToFileURL(tmp).href + "?t=" + Date.now());
  if (typeof mod.default !== "function") throw new Error(`${relative(root, file)} must export a default test function`);
  return mod.default;
}

async function settle() {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function headlessPage(): Promise<TestPage & { close: () => void }> {
  const { parseHTML } = await import("linkedom");
  const html = readFileSync(join(output, "index.html"), "utf8")
    .replace('window.mode = "dev"', 'window.mode = "prod"')
    .replace("<head>", '<head><base href="http://localhost/">');
  const { document, window } = parseHTML(html);
  const locationState = {
    href: "http://localhost/home",
    pathname: "/home",
    search: "",
    hash: "",
  };
  const applyPath = (path: string) => {
    const url = new URL(path, "http://localhost");
    locationState.href = url.href;
    locationState.pathname = url.pathname;
    locationState.search = url.search;
    locationState.hash = url.hash;
  };
  try {
    Object.defineProperty(window, "location", { configurable: true, value: locationState });
  } catch {
    (window as any).location = locationState;
  }
  if (!window.history || typeof window.history.pushState !== "function") {
    (window as any).history = {
      pushState(_state: unknown, _title: string, path: string) {
        applyPath(path);
      },
      replaceState(_state: unknown, _title: string, path: string) {
        applyPath(path);
      },
    };
  }
  (globalThis as any).window = window;
  (globalThis as any).document = document;
  (globalThis as any).Node = window.Node;
  (globalThis as any).HTMLElement = window.HTMLElement;
  (globalThis as any).history = window.history;
  (globalThis as any).__URA_SSR__ = false;

  process.env.URA_CODE = join(output, "ura", "code.js");
  register("../core/ura-hooks.mjs", import.meta.url);
  await import(pathToFileURL(outEntry).href + "?test=" + Date.now());
  const Ura = (await import(pathToFileURL(join(output, "ura", "code.js")).href)).default;

  const open = async (path: string) => {
    applyPath(path);
    if (window.history && typeof window.history.pushState === "function") {
      try {
        window.history.pushState({}, "", path);
      } catch {}
    }
    Ura.resetRuntime();
    document.getElementById("root")!.innerHTML = "";
    const refresh = (await import(pathToFileURL(join(output, "ura", "core", "router.js")).href)).refresh;
    if (typeof refresh === "function") refresh();
    else Ura.start();
    await settle();
  };

  return {
    open,
    async click(selector) {
      const node = document.querySelector(selector) as HTMLElement | null;
      if (!node) throw new Error(`missing ${selector}`);
      node.click();
      await settle();
    },
    async fill(selector, value) {
      const node = document.querySelector(selector) as HTMLInputElement | null;
      if (!node) throw new Error(`missing ${selector}`);
      node.value = value;
      node.dispatchEvent(new window.Event("input", { bubbles: true }));
      await settle();
    },
    async text(selector = "#root") {
      return document.querySelector(selector)?.textContent || "";
    },
    async see(value) {
      const root = document.getElementById("root");
      assertSee((root && root.textContent) || document.documentElement.textContent || "", value);
    },
    close() {},
  };
}

function mime(file: string) {
  const ext = extname(file);
  if (ext === ".js") return "text/javascript";
  if (ext === ".css") return "text/css";
  if (ext === ".html") return "text/html";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".json") return "application/json";
  return "application/octet-stream";
}

async function serveOut() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    let file = join(output, url === "/" ? "index.html" : url);
    if (!extname(file) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(output, "index.html");
    }
    if (!file.startsWith(output) || !existsSync(file)) {
      res.writeHead(404);
      res.end("missing");
      return;
    }
    let body = readFileSync(file);
    if (file.endsWith("index.html")) {
      body = Buffer.from(body.toString("utf8").replace('window.mode = "dev"', 'window.mode = "prod"'));
    }
    res.writeHead(200, { "Content-Type": mime(file) });
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return { server, port };
}

function chromeBin() {
  for (const bin of ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
    if (existsSync(bin)) return bin;
  }
  return null;
}

async function waitJson(port: number) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = (await res.json()) as { webSocketDebuggerUrl?: string; type?: string }[];
      const page = list.find((item) => item.webSocketDebuggerUrl && item.type === "page") || list.find((item) => item.webSocketDebuggerUrl);
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Chrome did not open a debugging page");
}

async function uiPage(appPort: number): Promise<TestPage & { close: () => void }> {
  const bin = chromeBin();
  if (!bin) throw new Error("No Chrome/Chromium found for --ui");
  const debugPort = 9223;
  const profile = mkdtempSync(join(tmpdir(), "ura-test-"));
  const child: ChildProcess = spawn(
    bin,
    [
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--window-size=960,720",
      `http://127.0.0.1:${appPort}/home`,
    ],
    { stdio: "ignore" },
  );

  const wsUrl = await waitJson(debugPort);
  const ws = new WebSocket(wsUrl);
  await new Promise<void>((resolve, reject) => {
    ws.addEventListener("open", () => resolve());
    ws.addEventListener("error", () => reject(new Error("Chrome debugging socket failed")));
  });

  let nextId = 0;
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (!message.id || !pending.has(message.id)) return;
    const job = pending.get(message.id)!;
    pending.delete(message.id);
    if (message.error) job.reject(new Error(message.error.message));
    else job.resolve(message.result);
  });

  const send = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<any>((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Runtime.enable");
  await send("Page.enable");

  const evaluate = async (expression: string) => {
    const result = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || "browser evaluation failed");
    }
    return result.result?.value;
  };

  const ready = async () => {
    for (let i = 0; i < 40; i++) {
      const ok = await evaluate("document.readyState === 'complete' && !!document.querySelector('#root')");
      if (ok) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error("page did not become ready");
  };

  return {
    async open(path) {
      await send("Page.navigate", { url: `http://127.0.0.1:${appPort}${path}` });
      await ready();
      await evaluate("new Promise((resolve) => setTimeout(resolve, 30))");
    },
    async click(selector) {
      const found = await evaluate(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node) return false;
        node.click();
        return true;
      })()`);
      if (!found) throw new Error(`missing ${selector}`);
      await evaluate("new Promise((resolve) => setTimeout(resolve, 30))");
    },
    async fill(selector, value) {
      const found = await evaluate(`(() => {
        const node = document.querySelector(${JSON.stringify(selector)});
        if (!node) return false;
        node.value = ${JSON.stringify(value)};
        node.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      })()`);
      if (!found) throw new Error(`missing ${selector}`);
      await evaluate("new Promise((resolve) => setTimeout(resolve, 30))");
    },
    async text(selector = "body") {
      return String(await evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent || ""`));
    },
    async see(value) {
      const body = String(await evaluate("document.body?.textContent || ''"));
      assertSee(body, value);
    },
    close() {
      ws.close();
      child.kill();
      rmSync(profile, { recursive: true, force: true });
    },
  };
}

(async () => {
  await compileApp();
  const files = walk(testsDir);
  if (!files.length) {
    ura.warn("no tests in tests/");
    return;
  }

  let page: (TestPage & { close: () => void }) | null = null;
  let server: ReturnType<typeof createServer> | null = null;
  try {
    const runtime = await headlessPage();
    if (ui) {
      const hosted = await serveOut();
      server = hosted.server;
      page = await uiPage(hosted.port);
      ura.log("ui window open");
    } else {
      page = runtime;
    }

    let failed = 0;
    for (const file of files) {
      const name = relative(root, file);
      const runtimeTest = name.includes(".runtime.test.");
      try {
        const test = await loadTest(file);
        await test(runtimeTest ? runtime : page);
        ura.log("pass", name);
      } catch (error) {
        failed++;
        ura.error("fail", name, (error as Error).message);
      }
    }
    if (ui) runtime.close();
    if (failed) process.exitCode = 1;
    else ura.log(`${files.length} passed`);
  } finally {
    page?.close();
    server?.close();
  }
})();
