import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  type Dirent,
} from "node:fs";
import { dirname, extname, join, relative } from "node:path";

export type WalkOpts = { skipDot?: boolean };

export function at(...parts: string[]) {
  return join(...parts);
}

function pathOf(parts: string[]) {
  return parts.length === 1 ? parts[0] : join(...parts);
}

export function exists(...parts: string[]) {
  return existsSync(pathOf(parts));
}

export function isFile(...parts: string[]) {
  try {
    const path = pathOf(parts);
    return existsSync(path) && statSync(path).isFile();
  } catch {
    return false;
  }
}

export function isDir(...parts: string[]) {
  try {
    const path = pathOf(parts);
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}

export function mtime(...parts: string[]) {
  return statSync(pathOf(parts)).mtimeMs;
}

export function skipDot(name: string) {
  return name.startsWith(".");
}

export function skipPath(path: string, root: string) {
  const rel = relative(root, path);
  if (!rel || rel.startsWith("..")) return false;
  return rel.split(/[/\\]/).some((part) => skipDot(part));
}

export function list(dir: string, opts: WalkOpts = {}): Dirent[] {
  if (!isDir(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter(
    (entry) => !(opts.skipDot && skipDot(entry.name)),
  );
}

export function names(dir: string, opts: WalkOpts = {}) {
  return list(dir, opts).map((entry) => entry.name);
}

export function read(...parts: string[]) {
  return readFileSync(pathOf(parts), "utf8");
}

export function readBuf(...parts: string[]) {
  return readFileSync(pathOf(parts));
}

export function mkdirp(...parts: string[]) {
  mkdirSync(pathOf(parts), { recursive: true });
}

export function write(path: string, data: string | NodeJS.ArrayBufferView) {
  mkdirp(dirname(path));
  writeFileSync(path, data);
}

export function writeIfMissing(path: string, data: string, force = false) {
  if (!force && exists(path)) return false;
  write(path, data);
  return true;
}

export function rm(...parts: string[]) {
  rmSync(pathOf(parts), { recursive: true, force: true });
}

export function copy(from: string, to: string) {
  mkdirp(dirname(to));
  copyFileSync(from, to);
}

export function copyDir(from: string, to: string) {
  cpSync(from, to, { recursive: true });
}

export function emptyDir(...parts: string[]) {
  const dir = pathOf(parts);
  if (!exists(dir)) return;
  for (const name of readdirSync(dir)) rm(dir, name);
}

export function walk(
  dir: string,
  visit: (full: string, entry: Dirent) => void | false,
  opts: WalkOpts = {},
) {
  for (const entry of list(dir, opts)) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (visit(full, entry) === false) continue;
      walk(full, visit, opts);
    } else {
      visit(full, entry);
    }
  }
}

export function walkFiles(
  dir: string,
  match?: (name: string, full: string) => boolean,
  opts: WalkOpts = {},
) {
  const out: string[] = [];
  walk(
    dir,
    (full, entry) => {
      if (entry.isFile() && (!match || match(entry.name, full))) out.push(full);
    },
    opts,
  );
  return out;
}

export function firstFile(...candidates: string[]) {
  return candidates.find((path) => isFile(path)) || null;
}

export function withExts(exts: string[], ...parts: string[]) {
  const base = pathOf(parts);
  return firstFile(...exts.map((ext) => (base.endsWith(ext) ? base : base + ext)));
}

export function resolveJs(...parts: string[]) {
  const base = pathOf(parts);
  return firstFile(base, base + ".js", at(base, "index.js"));
}

export function resolveOut(...parts: string[]) {
  const base = pathOf(parts);
  const found = resolveJs(base);
  if (found) return found;
  if (!extname(base) && isFile(base + ".css")) return base + ".css";
  return null;
}
