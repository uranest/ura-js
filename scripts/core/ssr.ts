import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { output, outEntry } from "./paths.ts";

let hooked = false;
let loaded = false;
let generation = 0;

function withGen(url: string) {
  if (!generation) return url;
  return url + (url.includes("?") ? "&" : "?") + "ssrgen=" + generation;
}

function writeGen() {
  writeFileSync(join(output, ".ssr-gen"), generation ? String(generation) : "");
}

async function installDom(html: string) {
  const { parseHTML } = await import("linkedom");
  const { document, window } = parseHTML(html);
  (globalThis as any).window = window;
  (globalThis as any).document = document;
  (globalThis as any).Node = window.Node;
  (globalThis as any).HTMLElement = window.HTMLElement;
  (globalThis as any).__URA_SSR__ = true;
  return document;
}

async function ensureApp() {
  if (!hooked) {
    process.env.URA_CODE = join(output, "ura", "code.js");
    register("./ura-hooks.mjs", import.meta.url);
    hooked = true;
  }
  if (!loaded) {
    await import(withGen(pathToFileURL(outEntry).href));
    loaded = true;
  }
}

function splitUrl(url: string) {
  const cut = url.indexOf("?");
  if (cut === -1) return { path: url || "/", search: "" };
  return { path: url.slice(0, cut) || "/", search: url.slice(cut) };
}

export async function renderDocument(url: string): Promise<string> {
  const indexPath = join(output, "index.html");
  if (!existsSync(indexPath) || !existsSync(outEntry))
    throw new Error("dev output is not ready");
  const shell = readFileSync(indexPath, "utf8");
  const document = await installDom(shell);
  await ensureApp();
  const { path, search } = splitUrl(url);
  const Ura = (
    await import(withGen(pathToFileURL(join(output, "ura", "code.js")).href))
  ).default;
  Ura.renderHtml(path, search);
  const html = document.documentElement.outerHTML;
  return html.startsWith("<!DOCTYPE") ? html : `<!DOCTYPE html>\n${html}`;
}

export function resetSsrCache() {
  loaded = false;
  generation += 1;
  writeGen();
}
