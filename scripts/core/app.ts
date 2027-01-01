import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { relative } from "node:path";
import { at, exists, list, read, walkFiles, withExts, write } from "./files.ts";
import {
  entryFile,
  outEntry,
  output,
  deriveNames,
  pagesDir,
  render,
  routeId,
  source,
  ura,
} from "./env.ts";
import { config } from "./config.ts";
import { islandsDir } from "./compile.ts";

// --- routes.ts ---
const PAGE_EXTS = [".jsx", ".tsx", ".js", ".ts"];
const LAYOUT_EXTS = [".jsx", ".tsx", ".js", ".ts"];

function layoutFile(): string | null {
  return withExts(LAYOUT_EXTS, source, "layout");
}

interface RouteEntry {
  importPath: string;
  id: string;
}

function scanRoutes(
  dir: string,
  routes: Record<string, RouteEntry>,
  used: Set<string>,
) {
  for (const entry of list(dir, { skipDot: true })) {
    if (!entry.isDirectory() || entry.name === "components") continue;
    const full = at(dir, entry.name);
    if (withExts(PAGE_EXTS, full, "page")) {
      const rel = relative(pagesDir, full).split(/[\\/]/);
      const routePath =
        "/" + rel.map((s) => s.replace(/^\[(.+)\]$/, ":$1")).join("/");
      let id = routeId(rel.map((s) => s.replace(/^\[(.+)\]$/, ":$1")));
      while (used.has(id)) id += "_";
      used.add(id);
      routes[routePath] = {
        importPath: "../pages/" + rel.join("/") + "/page.js",
        id,
      };
    }
    scanRoutes(full, routes, used);
  }
}

export function listRoutes(): string[] {
  const routes: Record<string, RouteEntry> = {};
  scanRoutes(pagesDir, routes, new Set());
  return Object.keys(routes).sort();
}

export function collectStyles(): string[] {
  const styles: string[] = [];
  const addSourceCss = (dir: string) => {
    for (const file of walkFiles(dir, (name) => /\.(css|scss)$/.test(name), { skipDot: true })) {
      styles.push(
        "/" +
          relative(source, file)
            .split(/[\\/]/)
            .join("/")
            .replace(/\.scss$/, ".css"),
      );
    }
  };
  addSourceCss(pagesDir);
  addSourceCss(at(source, "components"));
  addSourceCss(at(source, "ura", "ui"));
  if (exists(source, "layout.css")) styles.push("/layout.css");
  if (exists(source, "ura", "ui", "styles", "theme.css"))
    styles.unshift("/ura/ui/styles/theme.css");
  for (const file of walkFiles(at(output, "ura", "ui"), (name, full) => name.endsWith(".css") && !full.endsWith("/styles/theme.css"))) {
    styles.push("/" + relative(output, file).split(/[\\/]/).join("/"));
  }
  if (config.styling === "Tailwind CSS") styles.push("/pages/tailwind.css");
  return [...new Set(styles)];
}

function printRouteTable(routes: Record<string, RouteEntry>) {
  const entries = Object.entries(routes);
  if (!entries.length)
    return ura.warn("no routes found (add src/pages/<name>/page.jsx)");
  const w = Math.max(
    20,
    ...entries.map(([r, e]) => r.length + e.importPath.length + 5),
  );
  const line = (l: string) => ura.print("\x1b[36m" + l + "\x1b[0m");
  line("\n┌" + "─".repeat(w) + "┐");
  line("│ \x1b[1mROUTES\x1b[0m\x1b[36m" + " ".repeat(w - 7) + "│");
  line("├" + "─".repeat(w) + "┤");
  for (const [route, e] of entries) {
    const text = ` \x1b[33m${route}\x1b[0m → \x1b[32m${e.importPath}\x1b[0m`;
    const pad = w - (route.length + e.importPath.length + 4);
    line("│" + text + " ".repeat(Math.max(0, pad)) + "\x1b[36m│");
  }
  line("└" + "─".repeat(w) + "┘\n");
}

export function updateRoutes() {
  try {
    if (config.dirRouting !== "enable") {
      ura.warn("directory routing disabled");
      return;
    }
    const routes: Record<string, RouteEntry> = {};
    scanRoutes(pagesDir, routes, new Set());
    printRouteTable(routes);

    const styles = collectStyles();
    const defaultId = routes["/" + (config.defaultRoute ?? "")]?.id;
    const layout = layoutFile();
    const layoutImport = layout ? `import Layout from "../layout.js";` : "";
    const layoutSet = layout ? "Ura.setLayout(Layout);" : "";
    const frFile = Boolean(withExts([".ts", ".js"], source, "i18n", "fr"));
    const enFile = Boolean(withExts([".ts", ".js"], source, "i18n", "en"));
    const i18nImport =
      frFile && enFile
        ? `import fr from "../i18n/fr.js";\nimport en from "../i18n/en.js";`
        : "";
    const i18nSet = frFile && enFile ? "Ura.setMessages({ fr, en });" : "";

    const imports = Object.values(routes)
      .map(
        (e) =>
          `const ${e.id} = { load: () => import("${e.importPath}") };`,
      )
      .join("\n");
    const routeMap = [
      ...(defaultId ? [`  "/": ${defaultId},`] : []),
      ...Object.entries(routes).map(([path, e]) => `  "${path}": ${e.id},`),
    ].join("\n");

    write(
      entryFile,
      render("main.tpl", {
        imports,
        layoutImport,
        layoutSet,
        i18nImport,
        i18nSet,
        routes: routeMap,
        styles: JSON.stringify(styles, null, 2),
      }),
    );
    ura.log("routes + styles updated");
  } catch (error) {
    ura.error("updateRoutes:", (error as Error).message);
  }
}

// --- shell.ts ---
function styleTags() {
  return collectStyles()
    .map((href) => `  <link rel="stylesheet" href="${href}" />`)
    .join("\n");
}

export function writeShell(mode: "dev" | "prod" = "dev") {
  write(
    at(output, "index.html"),
    render("index.tpl", {
      lang: "fr",
      title: "Ura JS",
      mode,
      styles: styleTags(),
    }),
  );
  ura.log("shell: index.html");
}

export function shellExists() {
  return exists(output, "index.html");
}

// --- scaffold.ts ---
function vars(raw: string) {
  const isTS = config.typescript === "enable";
  const { Name, className, title } = deriveNames(raw);
  const route =
    "/" +
    raw
      .split("/")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => s.replace(/^\[(.+)\]$/, ":$1"))
      .join("/");
  return {
    name: raw,
    Name,
    className,
    title,
    route,
    tsIgnore: isTS ? "//@ts-ignore\n" : "",
    importExtras: isTS ? ", Ura, Props" : "",
    propsType: isTS ? ": Props" : "",
    vdomType: "",
    childrenType: isTS ? ": any" : "",
  };
}

const variant = () =>
  config.styling === "Tailwind CSS" ? "tailwind" : "plain";

export const generatePage = (name: string): string => {
  ura.log("scaffold page", name);
  return render(`page.${variant()}.tpl`, vars(name));
};

export const generateLayout = (): string =>
  render(`layout.${variant()}.tpl`, vars("layout"));

export const generateComponent = (name: string): string => {
  ura.log("scaffold component", name);
  return render(`component.${variant()}.tpl`, vars(name));
};

export const generateStyle = (
  name: string,
  kind: "layout" | "component" | "page",
): string => {
  if (config.styling === "Tailwind CSS") return "";
  const tpl =
    kind === "layout"
      ? "style-layout.tpl"
      : kind === "page"
        ? "style-page.tpl"
        : "style-component.tpl";
  return render(tpl, vars(name));
};

// --- ssr.ts ---
let hooked = false;
let loaded = false;
let generation = 0;

function withGen(url: string) {
  if (!generation) return url;
  return url + (url.includes("?") ? "&" : "?") + "ssrgen=" + generation;
}

function writeGen() {
  write(at(output, ".ssr-gen"), generation ? String(generation) : "");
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
    process.env.URA_CODE = at(output, "ura", "code.js");
    register("./ura-hooks.mjs", import.meta.url);
    hooked = true;
  }
  if (!loaded) {
    await import(withGen(pathToFileURL(outEntry).href));
    const islands: Record<string, unknown> = {};
    for (const entry of list(islandsDir())) {
      if (!entry.name.endsWith(".js")) continue;
      const mod = await import(withGen(pathToFileURL(at(islandsDir(), entry.name)).href));
      if (mod.id) islands[mod.id] = mod;
    }
    (globalThis as any).__URA_ISLANDS__ = islands;
    loaded = true;
  }
}

function splitUrl(url: string) {
  const cut = url.indexOf("?");
  if (cut === -1) return { path: url || "/", search: "" };
  return { path: url.slice(0, cut) || "/", search: url.slice(cut) };
}

function withMode(html: string, mode?: "dev" | "prod") {
  if (!mode) return html;
  return html.replace(/window\.mode\s*=\s*["'][^"']*["']/, `window.mode = "${mode}"`);
}

export async function renderDocument(url: string, mode?: "dev" | "prod"): Promise<string> {
  if (!exists(output, "index.html") || !exists(outEntry))
    throw new Error("dev output is not ready");
  const shell = read(output, "index.html");
  const document = await installDom(shell);
  await ensureApp();
  const { path, search } = splitUrl(url);
  const Ura = (
    await import(withGen(pathToFileURL(at(output, "ura", "code.js")).href))
  ).default;
  await Ura.renderHtml(path, search);
  const html = document.documentElement.outerHTML;
  const doc = html.startsWith("<!DOCTYPE") ? html : `<!DOCTYPE html>\n${html}`;
  return withMode(doc, mode);
}

export function resetSsrCache() {
  loaded = false;
  generation += 1;
  writeGen();
}

// --- prerender.ts ---
function writeHtml(route: string, html: string) {
  const file =
    route === "/"
      ? at(output, "index.html")
      : at(output, route.slice(1), "index.html");
  write(file, html);
}

export async function prerender() {
  const routes = listRoutes();
  const pages = new Set<string>(["/"]);
  for (const route of routes) {
    if (route.includes(":")) continue;
    pages.add(route);
  }
  for (const route of pages) {
    const html = await renderDocument(route);
    writeHtml(route, html);
    ura.log("prerender:", route);
  }
}
