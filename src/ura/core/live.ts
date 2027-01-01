import { isBrowser, loadCSS } from "./dom.js";
import { refresh, navigate, normalizePath, withBase } from "./router.js";
import { initI18n, mountToast } from "./hooks.js";

function stylePath(filename: string) {
  return withBase(normalizePath(filename));
}

function spaClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const node = event.target as HTMLElement | null;
  const link = node?.closest?.("a");
  if (!link) return;
  if (link.target && link.target !== "_self") return;
  let href = link.getAttribute("href");
  if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
  if (href.startsWith("#")) return;
  const base = String((window as any).URA_BASE || "").replace(/\/$/, "");
  if (base && (href === base || href.startsWith(base + "/"))) href = href.slice(base.length) || "/";
  if (!href.startsWith("/")) return;
  event.preventDefault();
  if (href.includes("#")) {
    const [path, hash] = href.split("#");
    navigate(path || "/");
    if (hash) {
      location.hash = hash;
      document.getElementById(hash)?.scrollIntoView();
    }
    return;
  }
  navigate(href);
}

function setEventListeners() {
  window.addEventListener("DOMContentLoaded", () => refresh());
  window.addEventListener("popstate", () => refresh());
  document.addEventListener("click", spaClick);
}

function sheetPath(link: HTMLLinkElement) {
  const base =
    (typeof location !== "undefined" && location.href) ||
    (typeof window !== "undefined" && window.location && window.location.href) ||
    "http://localhost/";
  return new URL(link.href, base).pathname;
}

function findSheet(path: string) {
  return [...document.querySelectorAll('link[rel="stylesheet"]')].find(
    (link) => sheetPath(link as HTMLLinkElement) === path,
  ) as HTMLLinkElement | undefined;
}

function handleCSSUpdate(filename: string) {
  if (typeof document === "undefined") return;
  const path = stylePath(filename);
  const link = findSheet(path);
  if (!link) {
    loadCSS(path);
    return;
  }
  const next = link.cloneNode() as HTMLLinkElement;
  next.href = link.href.split("?")[0] + "?t=" + Date.now();
  link.parentNode?.replaceChild(next, link);
}

let source: EventSource | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;

export function sync() {
  if (!isBrowser() || source) return;
  source = new EventSource("/__ura/reload");
  source.onmessage = (message) => {
    const event = JSON.parse(message.data);
    if (event.action === "reload") {
      window.location.reload();
    } else if (event.action === "update") {
      if (event.ext === ".css") handleCSSUpdate(event.pathname);
      else window.location.reload();
    }
  };
  source.onerror = () => {
    source?.close();
    source = null;
    if (retry) return;
    retry = setTimeout(() => {
      retry = null;
      sync();
    }, 1200);
  };
}

export function setStyles(list: string[]) {
  if (!isBrowser()) return;
  for (const elem of list) {
    const path = stylePath(elem);
    if (!findSheet(path)) loadCSS(path);
  }
}

function applyTheme() {
  if (!isBrowser()) return;
  const light = window.matchMedia?.("(prefers-color-scheme: light)").matches;
  document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
}

export function start() {
  if (!isBrowser()) return;
  applyTheme();
  window.matchMedia?.("(prefers-color-scheme: light)").addEventListener?.("change", applyTheme);
  initI18n();
  setEventListeners();
  mountToast();
  // @ts-ignore
  if (window.mode !== "prod") {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") sync();
  }
}
