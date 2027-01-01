import { dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { at, mkdirp, read, writeIfMissing } from "./files.ts";

// --- logger.ts ---
const tag = (code: string, label: string) => `\x1b[${code}m${label}\x1b[0m`;

export const ura = {
  log: (...args: unknown[]) => console.log(tag("36", "ura"), ...args),
  warn: (...args: unknown[]) => console.warn(tag("33", "warn"), ...args),
  error: (...args: unknown[]) => console.error(tag("31", "error"), ...args),
  print: (...args: unknown[]) => console.log(...args),
};

// --- paths.ts ---
const here = dirname(fileURLToPath(import.meta.url));
export const scriptsDir = at(here, "..");
export const root = at(scriptsDir, "..");
export const source = at(root, "src");
export const output = at(root, "out");
export const pagesDir = at(source, "pages");
export const templatesDir = at(scriptsDir, "templates");
export const contentDir = at(scriptsDir, "content");
export const uraDir = at(root, ".ura");
export const configPath = at(uraDir, "config.json");
export const entryFile = at(uraDir, "main.js");
export const outEntry = at(output, ".ura", "main.js");

export function ensureDirs() {
  mkdirp(source, "components");
  mkdirp(pagesDir);
  mkdirp(source, "assets");
  mkdirp(uraDir);
}

export const toOutKey = (absOut: string): string =>
  "/" + relative(output, absOut).split(sep).join("/");

export const outKeyForSource = (srcAbs: string): string =>
  "/" +
  relative(source, srcAbs)
    .split(sep)
    .join("/")
    .replace(/\.(tsx?|jsx)$/, ".js")
    .replace(/\.scss$/, ".css");

export function createFile(filePath: string, content: string, force = false) {
  if (writeIfMissing(filePath, content, force)) ura.log("Created:", relative(root, filePath));
  else ura.warn("Skipped (exists):", relative(root, filePath));
}

// --- template.ts ---
const cache = new Map<string, string>();
type Vars = Record<string, string | number>;

export function render(file: string, vars: Vars = {}): string {
  let tpl = cache.get(file);
  if (tpl === undefined) {
    tpl = read(templatesDir, file);
    cache.set(file, tpl);
  }
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    vars[key] !== undefined ? String(vars[key]) : "",
  );
}

// --- names.ts ---
export const capitalize = (s: string): string =>
  s.charAt(0).toUpperCase() + s.slice(1);

export const pascal = (s: string): string =>
  s.split(/[-_]/).filter(Boolean).map(capitalize).join("");

const segments = (raw: string): string[] =>
  raw
    .split("/")
    .map((s) => s.trim().replace(/^\[(.+)\]$/, "$1").replace(/^:(.+)$/, "$1"))
    .filter(Boolean);

export function deriveNames(raw: string) {
  const segs = segments(raw);
  return {
    Name: segs.map(pascal).join("") || "Page",
    className: segs.join("-").toLowerCase() || "page",
    title: segs.length ? pascal(segs[segs.length - 1]) : "Home",
  };
}

export const routeId = (segs: string[]): string => {
  const id = segs
    .map((s) => s.replace(/^:(.+)$/, "$1"))
    .flatMap((s) => s.split(/[-_]/))
    .filter(Boolean)
    .map(capitalize)
    .join("");
  if (!id) return "Index";
  // Import names can't start with a digit (e.g. a "404" route -> "R404").
  return /^[0-9]/.test(id) ? "R" + id : id;
};
