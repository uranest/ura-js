import { basename, dirname, extname, relative } from "node:path";
import ts from "typescript";
import {
  at,
  copy,
  exists,
  isDir,
  isFile,
  list,
  mkdirp,
  mtime,
  read,
  resolveOut,
  rm,
  skipPath,
  walkFiles,
  withExts,
  write,
} from "./files.ts";
import { output, render, root, source, ura } from "./env.ts";
import { config } from "./config.ts";

// --- resolve.ts ---
const SRC_EXTS = [".ts", ".tsx", ".js", ".jsx"];

function withIndex(base: string, root: string) {
  if (isFile(base)) return base;
  const file = withExts(SRC_EXTS, base);
  if (file) return file;
  if (isDir(base)) {
    const index = withExts(SRC_EXTS, base, "index");
    if (index) return index;
  }
  if (dirname(base).startsWith(root) && isFile(base + ".js")) return base + ".js";
  return null;
}

export function resolveSourceImport(spec: string, fromFile?: string) {
  if (spec.startsWith("@/")) return withIndex(at(source, spec.slice(2)), source);
  if (spec.startsWith(".") && fromFile) return withIndex(at(dirname(fromFile), spec), source);
  return null;
}

export function resolveOutImport(spec: string, fromFile?: string) {
  const clean = spec.split("?")[0];
  if (clean.startsWith("@/")) return resolveOut(output, clean.slice(2));
  if (clean.startsWith("/")) return resolveOut(output, clean.slice(1));
  if (clean.startsWith(".") && fromFile) return resolveOut(dirname(fromFile), clean);
  return null;
}

export function emitImportPath(spec: string, fromFile: string) {
  if (/\.(js|css|json|mjs)$/.test(spec)) return spec;
  const resolved = resolveSourceImport(spec, fromFile);
  if (!resolved) return spec;
  if (spec.startsWith("@/")) {
    const rel = resolved
      .slice(source.length)
      .split(/[\\/]/)
      .join("/")
      .replace(/\.(tsx?|jsx)$/, ".js");
    return "@" + rel;
  }
  if (spec.startsWith(".")) {
    let rel = resolved
      .slice(dirname(fromFile).length)
      .split(/[\\/]/)
      .join("/")
      .replace(/\.(tsx?|jsx)$/, ".js");
    if (!rel.startsWith(".")) rel = "./" + rel.replace(/^\//, "");
    return rel;
  }
  return spec;
}

// --- islands.ts ---
export type IslandFile = { id: string; code: string; outFile: string };

function islandId(srcFile: string, index: number) {
  const rel = relative(source, srcFile).split(/[\\/]/).join("-").replace(/\W+/g, "-");
  return `${rel}-${index}`;
}

function parse(srcFile: string, code: string) {
  return ts.createSourceFile(
    srcFile,
    code,
    ts.ScriptTarget.Latest,
    true,
    srcFile.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function isServerTag(node: ts.JsxTagNameExpression) {
  return (
    ts.isPropertyAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === "Ura" &&
    node.name.text === "server"
  );
}

function usedNames(node: ts.Node, names: Set<string>) {
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child)) names.add(child.text);
    ts.forEachChild(child, visit);
  };
  visit(node);
}

function importedNames(decl: ts.ImportDeclaration) {
  const names: string[] = [];
  const clause = decl.importClause;
  if (!clause) return names;
  if (clause.name) names.push(clause.name.text);
  const bindings = clause.namedBindings;
  if (bindings && ts.isNamespaceImport(bindings)) names.push(bindings.name.text);
  if (bindings && ts.isNamedImports(bindings)) {
    for (const item of bindings.elements) names.push(item.name.text);
  }
  return names;
}

function localDecls(sf: ts.SourceFile) {
  const decls = new Map<string, ts.Node>();
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name) decls.set(stmt.name.text, stmt);
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) decls.set(decl.name.text, stmt);
      }
    }
  }
  return decls;
}

function expandNames(names: Set<string>, decls: Map<string, ts.Node>) {
  let grew = true;
  while (grew) {
    grew = false;
    for (const name of [...names]) {
      const decl = decls.get(name);
      if (!decl) continue;
      const before = names.size;
      usedNames(decl, names);
      if (names.size > before) grew = true;
    }
  }
}

function cutRanges(code: string, ranges: { start: number; end: number }[]) {
  ranges.sort((a, b) => b.start - a.start);
  let next = code;
  for (const range of ranges) next = next.slice(0, range.start) + next.slice(range.end);
  return next.replace(/\n{3,}/g, "\n\n");
}

function dropUnusedImports(code: string, srcFile: string) {
  const sf = parse(srcFile, code);
  const cuts: { start: number; end: number }[] = [];
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const names = importedNames(stmt);
    if (!names.length) continue;
    const rest = code.slice(0, stmt.getStart(sf)) + code.slice(stmt.getEnd());
    if (!names.some((name) => new RegExp(`\\b${name}\\b`).test(rest))) {
      cuts.push({ start: stmt.getStart(sf), end: stmt.getEnd() });
    }
  }
  return cutRanges(code, cuts);
}

function dropUnusedLocals(code: string, srcFile: string, names: Set<string>) {
  if (!names.size) return code;
  const sf = parse(srcFile, code);
  const decls = localDecls(sf);
  const cuts: { start: number; end: number }[] = [];
  for (const name of names) {
    const decl = decls.get(name);
    if (!decl) continue;
    const text = decl.getText(sf);
    const hits = (value: string) => value.match(new RegExp(`\\b${name}\\b`, "g"))?.length || 0;
    if (hits(code) <= hits(text)) cuts.push({ start: decl.getStart(sf), end: decl.getEnd() });
  }
  return cutRanges(code, cuts);
}

export function extractIslands(code: string, srcFile: string) {
  if (!code.includes("Ura.server")) {
    return { client: code, islands: [] as IslandFile[] };
  }

  const sf = parse(srcFile, code);
  const decls = localDecls(sf);
  const islands: {
    id: string;
    inner: string;
    names: Set<string>;
    start: number;
    end: number;
  }[] = [];
  let index = 0;

  const collect = (node: ts.Node) => {
    if (ts.isJsxElement(node) && isServerTag(node.openingElement.tagName)) {
      const id = islandId(srcFile, index++);
      const inner = node.children.map((child) => child.getText(sf)).join("");
      const names = new Set<string>();
      usedNames(node, names);
      expandNames(names, decls);
      islands.push({ id, inner, names, start: node.getStart(sf), end: node.getEnd() });
    }
    ts.forEachChild(node, collect);
  };
  collect(sf);

  if (!islands.length) return { client: code, islands: [] as IslandFile[] };

  let client = code;
  for (const island of [...islands].sort((a, b) => b.start - a.start)) {
    client =
      client.slice(0, island.start) +
      `<Ura.server id="${island.id}" />` +
      client.slice(island.end);
  }
  client = dropUnusedImports(client, srcFile);

  const islandOnly = new Set<string>();
  for (const island of islands) {
    for (const name of island.names) {
      if (decls.has(name)) islandOnly.add(name);
    }
  }
  client = dropUnusedLocals(client, srcFile, islandOnly);

  const imports = sf.statements.filter(ts.isImportDeclaration);
  const islandDir = at(output, ".ura", "islands");
  mkdirp(islandDir);

  const files: IslandFile[] = islands.map((island) => {
    const kept = imports
      .filter((decl) => {
        const spec = decl.moduleSpecifier.getText(sf).replace(/['"]/g, "");
        if (spec === "ura") return true;
        return importedNames(decl).some((name) => island.names.has(name));
      })
      .map((decl) => decl.getText(sf));
    const helpers = [...decls.entries()]
      .filter(([name]) => island.names.has(name))
      .map(([, node]) => node.getText(sf));
    const body = `${kept.join("\n")}
${helpers.join("\n")}
export function render() {
  return (
    <>
      ${island.inner}
    </>
  );
}
export const id = ${JSON.stringify(island.id)};
`;
    return {
      id: island.id,
      code: body,
      outFile: at(islandDir, island.id + ".js"),
    };
  });

  return { client, islands: files };
}

export function islandsDir() {
  return at(output, ".ura", "islands");
}

// --- transpile.ts ---
const compilerOptions: ts.CompilerOptions = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2020,
  jsx: ts.JsxEmit.React,
  jsxFactory: "Ura.e",
  jsxFragmentFactory: "Ura.fr",
  esModuleInterop: true,
};

const cache = new Map<string, number>();

function rewriteImports(code: string, srcFile: string) {
  return code.replace(
    /((?:from|import)\s*\(?\s*["'])([^"']+)(["'])/g,
    (full, start: string, spec: string, end: string) => {
      if (spec === "ura" || spec.startsWith("node:")) return full;
      if (spec.startsWith(".") || spec.startsWith("@/")) {
        return start + emitImportPath(spec, srcFile) + end;
      }
      return full;
    },
  );
}

export async function transpileFile(srcFile: string) {
  const stamp = mtime(srcFile);
  if (cache.get(srcFile) === stamp) return;

  ura.log("transpile:", relative(source, srcFile));
  const raw = read(srcFile);
  const extracted = extractIslands(raw, srcFile);
  let out = ts.transpileModule(extracted.client, {
    compilerOptions,
    fileName: srcFile,
  }).outputText;

  out = rewriteImports(out, srcFile);

  const usesUra = out.includes("Ura.e(") || out.includes("Ura.fr(");
  const hasUra =
    /(^|\n)\s*import\s+Ura[\s,]/.test(out) ||
    /import\s*\{[^}]*\bUra\b[^}]*\}\s*from\s*["']ura["']/.test(out);
  if (usesUra && !hasUra) out = `import Ura from "ura";\n${out}`;

  const outFile = srcFile
    .replace(source, output)
    .replace(/\.(tsx?|jsx?)$/, ".js");
  write(outFile, out);

  for (const island of extracted.islands) {
    let islandOut = ts.transpileModule(island.code, {
      compilerOptions,
      fileName: srcFile,
    }).outputText;
    islandOut = rewriteImports(islandOut, srcFile);
    islandOut = islandOut.replace(
      /((?:from|import)\s*\(?\s*["'])([^"']+)(["'])/g,
      (full, start: string, spec: string, end: string) => {
        if (spec === "ura" || spec.startsWith("node:")) return full;
        let target: string | null = null;
        if (spec.startsWith("@/")) target = at(output, spec.slice(2));
        else if (spec.startsWith(".")) {
          const fromOut = srcFile.replace(source, output).replace(/\.(tsx?|jsx?)$/, ".js");
          target = at(dirname(fromOut), spec);
        }
        if (!target) return full;
        let rel = relative(dirname(island.outFile), target).split(/[\\/]/).join("/");
        if (!rel.startsWith(".")) rel = "./" + rel;
        return start + rel + end;
      },
    );
    if (
      (islandOut.includes("Ura.e(") || islandOut.includes("Ura.fr(")) &&
      !/(^|\n)\s*import\s+Ura[\s,]/.test(islandOut)
    ) {
      islandOut = `import Ura from "ura";\n${islandOut}`;
    }
    write(island.outFile, islandOut);
  }

  cache.set(srcFile, stamp);
}

export function resetTranspileCache() {
  cache.clear();
}

// --- styles.ts ---
export async function handleSass(srcFile: string) {
  try {
    const sass = await import("sass");
    const result = sass.compile(srcFile);
    const outFile = at(
      dirname(srcFile.replace(source, output)),
      basename(srcFile, ".scss") + ".css",
    );
    write(outFile, result.css);
    ura.log("sass:", relative(source, srcFile));
  } catch (error) {
    ura.error("sass failed (run `npm i sass`):", (error as Error).message);
  }
}

export async function handleTailwind() {
  if (config.styling !== "Tailwind CSS") return;
  try {
    const postcss = (await import("postcss")).default;
    const tailwindcss = (await import("tailwindcss")).default;
    const confPath = at(root, "tailwind.config.js");
    if (!exists(confPath)) write(confPath, render("tailwind.config.tpl"));
    const tailwindConfig = (
      await import(confPath + `?t=${mtime(confPath)}`)
    ).default;
    const input =
      "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n";
    const result = await postcss([tailwindcss(tailwindConfig)]).process(input, {
      from: undefined,
    });
    write(at(output, "pages", "tailwind.css"), result.css);
    ura.log("tailwind: rebuilt pages/tailwind.css");
  } catch (error) {
    ura.error(
      "tailwind failed (run `npm i tailwindcss postcss`):",
      (error as Error).message,
    );
  }
}

// --- pipeline.ts ---
const TRANSPILE = new Set([".ts", ".tsx", ".js", ".jsx"]);

export async function handleCopy(pathname: string) {
  try {
    if (skipPath(pathname, source)) return;
    if (isDir(pathname)) {
      await Promise.all(list(pathname, { skipDot: true }).map((entry) => handleCopy(at(pathname, entry.name))));
      return;
    }
    const ext = extname(pathname).toLowerCase();
    if (TRANSPILE.has(ext)) {
      await transpileFile(pathname);
    } else if (ext === ".scss") {
      await handleSass(pathname);
    } else {
      const dest = pathname.replace(source, output);
      copy(pathname, dest);
      ura.log("copy:", relative(source, pathname));
    }
  } catch (error) {
    ura.error("copy:", pathname, (error as Error).message);
  }
}

export async function handleDelete(srcName: string) {
  const outName = srcName
    .replace(source, output)
    .replace(/\.(ts|tsx|jsx|js)$/i, ".js")
    .replace(/\.(scss|css)$/i, ".css");
  try {
    if (!exists(outName)) return;
    if (isDir(outName)) {
      rm(outName);
      ura.log("delete dir:", relative(output, outName));
      return;
    }
    const exts = /\.(ts|tsx|jsx|js)$/i.test(srcName)
      ? [".ts", ".tsx", ".jsx", ".js"]
      : /\.(scss|css)$/i.test(srcName)
        ? [".scss", ".css"]
        : null;
    if (exts) {
      const base = srcName.replace(/\.(ts|tsx|jsx|js|scss|css)$/i, "");
      if (exts.some((ext) => exists(base + ext))) return;
    }
    rm(outName);
    ura.log("delete:", relative(output, outName));
  } catch (error) {
    ura.error("delete:", relative(output, outName), (error as Error).message);
  }
}

// --- prune.ts ---
const KEEP_PREFIX = [
  "/ura/code.js",
  "/ura/core/",
  "/ura/ui/styles/theme.css",
  "/.ura/main.js",
  "/index.html",
  "/layout.css",
  "/assets/",
  "/i18n/",
  "/pages/",
  "/components/",
];

function importsOf(file: string) {
  if (!exists(file) || !file.endsWith(".js")) return [] as string[];
  const found: string[] = [];
  const re = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  const code = read(file);
  while ((match = re.exec(code))) found.push(match[1]);
  return found;
}

function keyOf(abs: string) {
  return "/" + relative(output, abs).split(/[\\/]/).join("/");
}

function alwaysKeep(key: string) {
  return KEEP_PREFIX.some((prefix) => key === prefix || key.startsWith(prefix));
}

export function pruneClientOut() {
  const reached = new Set<string>();
  const queue: string[] = [];

  const add = (abs: string | null) => {
    if (!abs || reached.has(abs)) return;
    reached.add(abs);
    queue.push(abs);
    if (abs.endsWith(".js")) {
      const css = abs.replace(/\.js$/, ".css");
      if (exists(css)) reached.add(css);
      const folderCss = at(dirname(abs), dirname(abs).split(/[\\/]/).pop() + ".css");
      if (exists(folderCss)) reached.add(folderCss);
    }
  };

  add(at(output, ".ura", "main.js"));
  add(at(output, "ura", "code.js"));
  for (const file of walkFiles(at(output, "ura", "core"))) add(file);
  for (const file of walkFiles(at(output, "pages"))) add(file);
  for (const file of walkFiles(at(output, "components"))) add(file);
  for (const file of walkFiles(at(output, "i18n"))) add(file);
  if (exists(output, "layout.css")) reached.add(at(output, "layout.css"));
  if (exists(output, "ura", "ui", "styles", "theme.css")) {
    reached.add(at(output, "ura", "ui", "styles", "theme.css"));
  }

  while (queue.length) {
    const file = queue.pop()!;
    for (const spec of importsOf(file)) {
      if (spec === "ura") {
        add(at(output, "ura", "code.js"));
        continue;
      }
      add(resolveOutImport(spec, file));
    }
  }

  let removed = 0;
  for (const file of walkFiles(at(output, "ura", "ui"))) {
    const key = keyOf(file);
    if (alwaysKeep(key) || reached.has(file)) continue;
    rm(file);
    removed++;
  }

  for (const file of walkFiles(output)) {
    if (!file.endsWith(".js") && !file.endsWith(".css")) continue;
    const key = keyOf(file);
    if (key.startsWith("/.ura/islands/")) continue;
    if (alwaysKeep(key) || reached.has(file)) continue;
    if (key.startsWith("/ura/ui/")) continue;
    if (isFile(file) && !key.startsWith("/ura/core/")) {
      if (key.includes("/ssr-") || key.endsWith(".server.js")) {
        rm(file);
        removed++;
      }
    }
  }

  if (removed) ura.log(`pruned ${removed} unused client file${removed === 1 ? "" : "s"}`);
  return reached;
}

export function reachedKitStyles(reached: Set<string>) {
  const styles: string[] = [];
  for (const file of reached) {
    if (!file.endsWith(".css")) continue;
    const key = keyOf(file);
    if (key.startsWith("/ura/ui/") && key !== "/ura/ui/styles/theme.css") styles.push(key);
  }
  return styles.sort();
}

export function sourceHasUi() {
  return exists(source, "ura", "ui");
}
