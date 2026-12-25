import { Props } from "./types.js";
import { e } from "./view.js";
import {
  blankFrame,
  display,
  flushEffects,
  materialize,
  mountNodes,
  rebindFrames,
  rerender,
  resetView,
  runFrame,
  unmountFrame,
  useState,
} from "./view.js";
import type { Frame } from "./types.js";
import { resetToast } from "./toast.js";

function loc() {
  if ((globalThis as any).__URA_SSR__) {
    return {
      pathname: (globalThis as any).__URA_PATH__ || "/",
      search: (globalThis as any).__URA_SEARCH__ || "",
      href: "http://localhost" + ((globalThis as any).__URA_PATH__ || "/"),
    };
  }
  if (typeof window !== "undefined" && window.location) return window.location;
  return { pathname: "/", search: "", href: "http://localhost/" };
}

function ErrorPage(props: any) {
  const brand = "#007acc";
  return e(
    "div",
    {
      style: {
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "18px",
        padding: "24px",
        textAlign: "center",
        background:
          "radial-gradient(900px 500px at 50% -10%, #16243a 0%, #0f0e17 60%)",
        color: "#e6e4f0",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      },
    },
    e(
      "div",
      {
        style: {
          fontSize: "clamp(72px, 18vw, 170px)",
          fontWeight: "800",
          lineHeight: "1",
          letterSpacing: "-4px",
          color: brand,
          textShadow: `0 8px 40px ${brand}55`,
        },
      },
      "404",
    ),
    e(
      "h1",
      {
        style: {
          fontSize: "clamp(20px, 4vw, 30px)",
          fontWeight: "700",
          margin: "0",
        },
      },
      "Page not found",
    ),
    e(
      "p",
      {
        style: {
          margin: "0",
          maxWidth: "440px",
          lineHeight: "1.6",
          color: "#9b97b3",
        },
      },
      "No route matches ",
      e(
        "code",
        {
          style: {
            background: "#1a1825",
            border: "1px solid #2e2b3d",
            borderRadius: "6px",
            padding: "2px 8px",
            color: brand,
            fontFamily: "ui-monospace, Menlo, monospace",
          },
        },
        props.message,
      ),
    ),
    e(
      "a",
      {
        onclick: () => navigate("/"),
        style: {
          marginTop: "6px",
          cursor: "pointer",
          background: brand,
          color: "#fff",
          padding: "11px 22px",
          borderRadius: "10px",
          fontWeight: "600",
          boxShadow: `0 8px 24px ${brand}40`,
        },
      },
      "Back home",
    ),
  );
}

export const Routes: { [path: string]: Function } = {};
let Layout: Function | null = null;

export function setLayout(fn: Function | null) {
  Layout = fn;
}

function routeView(fn: Function, props: Props) {
  return Layout ? e(Layout, props, e(fn, props)) : e(fn, props);
}

function resetRoutes() {
  Object.keys(Routes).forEach((key) => delete Routes[key]);
  Routes["*"] = () => ErrorPage({ message: loc().pathname });
}

resetRoutes();

function cleanPath(path: string) {
  if (path === "*") return path;
  if (!path.startsWith("/")) path = "/" + path;
  path = path.replace(/\/+/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

export function setRoute(path: string, call: Function) {
  Routes[path] = call;
}

export function matchRoute(path: string): {
  fn: Function;
  params: Record<string, string>;
  pattern: string;
} {
  path = cleanPath(path);
  if (Routes[path]) return { fn: Routes[path], params: {}, pattern: path };

  const segs = path.split("/").filter(Boolean);
  for (const pattern of Object.keys(Routes)) {
    if (pattern === "*" || !pattern.includes(":")) continue;
    const pSegs = pattern.split("/").filter(Boolean);
    if (pSegs.length !== segs.length) continue;

    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < pSegs.length; i++) {
      if (pSegs[i].startsWith(":")) {
        params[pSegs[i].slice(1)] = decodeURIComponent(segs[i]);
      } else if (pSegs[i] !== segs[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { fn: Routes[pattern], params, pattern };
  }
  return { fn: Routes["*"], params: {}, pattern: "*" };
}

export function getRoute(path = loc().pathname) {
  return matchRoute(path).fn;
}

export function getRouteParams(path = loc().pathname) {
  return matchRoute(path).params;
}

const Titles: { [path: string]: string | ((props: any) => string) } = {};

function normalizePage(mod: any): {
  component: Function | null;
  keepAlive?: boolean;
  title?: string | ((props: any) => string);
} {
  if (!mod) return { component: null };
  const def = typeof mod === "object" && "default" in mod ? mod.default : mod;
  if (typeof def === "function") {
    return {
      component: def,
      keepAlive: mod.keepAlive ?? def.keepAlive,
      title: mod.title ?? def.title,
    };
  }
  if (def && typeof def === "object") {
    return {
      component: def.page,
      keepAlive: def.keepAlive,
      title: def.title,
    };
  }
  return { component: null };
}

export function setRoutes(currRoutes: { [path: string]: any }) {
  resetRoutes();
  KeepAlive.clear();
  for (const k of Object.keys(Titles)) delete Titles[k];
  for (const key of Object.keys(currRoutes)) {
    const { component, keepAlive, title } = normalizePage(currRoutes[key]);
    if (typeof component !== "function") continue;
    const path = key === "/" ? "/" : cleanPath(key);
    Routes[path] = component;
    if (keepAlive) KeepAlive.add(path);
    if (title != null) Titles[path] = title;
  }
  if (Routes["/404"]) {
    Routes["*"] = Routes["/404"];
    if (Titles["/404"] != null) Titles["*"] = Titles["/404"];
  }
}

function applyTitle(pattern: string, props: any) {
  if (typeof document === "undefined") return;
  const title = Titles[pattern];
  if (title == null) return;
  document.title = typeof title === "function" ? title(props) : title;
}

let navigate_handler: Function | null = null;

export function onNavigate(callback: Function) {
  navigate_handler = callback;
}

export function siteBase() {
  const base = String((globalThis as any).URA_BASE || "");
  if (!base || base === "/") return "";
  return base.endsWith("/") ? base.slice(0, -1) : base;
}

export function withBase(path: string) {
  const base = siteBase();
  if (!base) return path;
  const cut = path.search(/[?#]/);
  const head = cut === -1 ? path : path.slice(0, cut);
  const tail = cut === -1 ? "" : path.slice(cut);
  const next = normalizePath(head);
  if (next === "/") return `${base}/${tail}`;
  return `${base}${next}${tail}`;
}

export function normalizePath(path: string) {
  if (!path || path == "") return "/";
  path = path.replace(/^\s+|\s+$/gm, "");
  const base = siteBase();
  if (base && (path === base || path.startsWith(base + "/"))) {
    path = path.slice(base.length) || "/";
  }
  if (!path.startsWith("/") && !path.startsWith("./")) path = "/" + path;
  path = path.replace(/\/{2,}/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path;
}

export function getParams() {
  const res: Record<string, string> = {};
  const urlParams = new URLSearchParams(loc().search);
  for (const [key, value] of urlParams) res[key] = value;
  return res;
}

export function setQuery(key: string, value: any) {
  if (typeof window === "undefined" || (globalThis as any).__URA_SSR__) return;
  const url = new URL(window.location.href);
  const urlParams = url.searchParams;
  if (value === null || value === undefined) urlParams.delete(key);
  else urlParams.set(key, value);
  window.history.replaceState({}, "", `${url.pathname}?${urlParams}`);
}

export function useParams() {
  const { value, set: setParams } = useState(getParams());
  const set = (key: string, next: any) => {
    setQuery(key, next);
    setParams(getParams());
  };
  return { value, set };
}

const KeepAlive = new Set<string>();

export function setKeepAlive(map: { [path: string]: any }) {
  KeepAlive.clear();
  for (const key of Object.keys(map)) if (map[key]) KeepAlive.add(cleanPath(key));
}

type CacheEntry = { frame: Frame; nodes: Node[] };

const routeCache: { map: Map<string, CacheEntry>; order: string[]; max: number } =
  {
    map: new Map(),
    order: [],
    max: 10,
  };
const scrollCache: { [pattern: string]: number } = {};

function cachePut(key: string, entry: CacheEntry) {
  routeCache.map.set(key, entry);
  routeCache.order = routeCache.order.filter((k) => k !== key);
  routeCache.order.push(key);
  while (routeCache.order.length > routeCache.max) {
    const evicted = routeCache.order.shift()!;
    const evictedEntry = routeCache.map.get(evicted);
    routeCache.map.delete(evicted);
    if (evictedEntry) {
      unmountFrame(evictedEntry.frame);
      for (const node of evictedEntry.nodes) node.parentNode?.removeChild(node);
    }
  }
}

function cacheTake(key: string): CacheEntry | undefined {
  const entry = routeCache.map.get(key);
  routeCache.map.delete(key);
  routeCache.order = routeCache.order.filter((k) => k !== key);
  return entry;
}

let currentPattern: string | null = null;
let currentPath: string | null = null;
let pageFrame: Frame | null = null;
let pageFn: Function | null = null;
let pageProps: Props = {};

function pageRender(props: Props) {
  return routeView(pageFn as Function, props);
}

function rootDom() {
  return document.getElementById("root");
}

function clearRoot(root: any) {
  while (root.firstChild) root.removeChild(root.firstChild);
}

function showRoute(fn: Function, props: Props, pattern: string, path: string) {
  const root = rootDom();
  if (!root) return;

  if (!pageFrame) {
    pageFn = fn;
    pageProps = props;
    pageFrame = blankFrame(pageRender);
    const nodes = runFrame(pageFrame, props, null);
    mountNodes(root, nodes);
    rebindFrames(root);
    pageFrame.nodes = Array.from(root.childNodes);
    currentPattern = pattern;
    currentPath = path;
    flushEffects();
    return;
  }

  if (
    currentPattern === pattern &&
    currentPath === path &&
    pageFrame &&
    !KeepAlive.has(pattern)
  ) {
    pageFn = fn;
    pageProps = props;
    pageFrame.props = props;
    rerender(pageFrame);
    rebindFrames(root);
    pageFrame.nodes = Array.from(root.childNodes);
    currentPattern = pattern;
    currentPath = path;
    flushEffects();
    if (typeof window !== "undefined" && !(globalThis as any).__URA_SSR__)
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    return;
  }

  if (pageFrame) {
    if (currentPattern && currentPath && KeepAlive.has(currentPattern)) {
      if (typeof window !== "undefined") scrollCache[currentPath] = window.scrollY;
      for (const node of pageFrame.nodes) node.parentNode?.removeChild(node);
      cachePut(currentPath, { frame: pageFrame, nodes: pageFrame.nodes });
    } else {
      unmountFrame(pageFrame);
      for (const node of pageFrame.nodes) node.parentNode?.removeChild(node);
    }
  }

  const cached = KeepAlive.has(pattern) ? cacheTake(path) : undefined;
  if (cached) {
    pageFrame = cached.frame;
    pageFn = fn;
    pageProps = props;
    pageFrame.props = props;
    for (const node of cached.nodes) root.appendChild(node);
    rerender(pageFrame);
    rebindFrames(root);
    pageFrame.nodes = Array.from(root.childNodes);
    if (typeof window !== "undefined" && scrollCache[path] != null)
      window.scrollTo(0, scrollCache[path]);
  } else {
    pageFn = fn;
    pageProps = props;
    pageFrame = blankFrame(pageRender);
    const nodes = runFrame(pageFrame, props, null);
    clearRoot(root);
    for (const node of nodes) root.appendChild(node);
    rebindFrames(root);
    pageFrame.nodes = Array.from(root.childNodes);
  }

  currentPattern = pattern;
  currentPath = path;
  flushEffects();
}

export function refresh(extra: any = null) {
  if (navigate_handler) navigate_handler();
  const path = normalizePath(loc().pathname || "*");
  const { fn, params: routeParams, pattern } = matchRoute(path);
  const props = { ...routeParams, ...getParams(), ...(extra || {}) };
  applyTitle(pattern, props);
  showRoute(fn, props, pattern, path);
}

export function navigate(route: string, params: Record<string, any> = {}) {
  if (typeof window === "undefined" || (globalThis as any).__URA_SSR__) return;
  route = normalizePath(route);
  if (Object.keys(params).length > 0) {
    const queryString = new URLSearchParams(params).toString();
    route = `${route}?${queryString}`;
  }
  window.history.pushState({}, "", withBase(route));
  return refresh();
}

export function useNavigate() {
  return { navigate };
}

export function getCurrentRoute() {
  return normalizePath(loc().pathname || "*");
}

export function In(path: string) {
  return normalizePath(path) === getCurrentRoute();
}

export function useRoute() {
  return { path: getCurrentRoute() };
}

export function useRouteParams() {
  return { params: getRouteParams() };
}

export function useIn(path: string) {
  return { match: In(path) };
}

export function useOnNavigate(callback: Function) {
  onNavigate(callback);
  return {
    stop: () => {
      if (navigate_handler === callback) navigate_handler = null;
    },
  };
}

export function useRefresh() {
  return { refresh };
}

export function useLocation() {
  const url = loc();
  return {
    path: getCurrentRoute(),
    search: url.search || "",
    href: url.href || "",
  };
}

export function useSearchParams() {
  return useParams();
}

export function resetRuntime() {
  resetToast();
  if (pageFrame) unmountFrame(pageFrame);
  resetView();
  pageFrame = null;
  pageFn = null;
  pageProps = {};
  currentPattern = null;
  currentPath = null;
  routeCache.map.clear();
  routeCache.order = [];
  const root = typeof document !== "undefined" ? rootDom() : null;
  if (root) clearRoot(root);
}

export function renderHtml(path: string, search = "") {
  (globalThis as any).__URA_PATH__ = path;
  (globalThis as any).__URA_SEARCH__ = search.startsWith("?")
    ? search
    : search
      ? "?" + search
      : "";
  resetRuntime();
  refresh();
  const root = rootDom();
  return {
    html: root ? root.innerHTML : "",
    title: typeof document !== "undefined" ? document.title : "",
  };
}

export { display, materialize };
