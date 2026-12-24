import { loadCSS } from "./utils.js";
import { refresh, navigate, normalizePath, withBase } from "./router.js";
import { isBrowser } from "./dom.js";
import { mountToast } from "./toast.js";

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

function handleCSSUpdate(filename: string) {
  if (typeof document === "undefined") return;
  const path = stylePath(filename);
  let found = false;
  document.querySelectorAll('link[rel="stylesheet"]').forEach((link: any) => {
    const base =
      (typeof location !== "undefined" && location.href) ||
      (typeof window !== "undefined" && window.location && window.location.href) ||
      "http://localhost/";
    const linkUri = new URL(link.href, base).pathname;
    if (linkUri === path) {
      found = true;
      const newLink = link.cloneNode();
      newLink.href = link.href.split("?")[0] + "?t=" + new Date().getTime();
      link.parentNode.replaceChild(newLink, link);
      return;
    }
  });
  if (!found) loadCSS(path);
}

export function sync() {
  if (!isBrowser()) return;
  const es = new EventSource("/__ura/reload");
  es.onmessage = (message) => {
    const event = JSON.parse(message.data);
    if (event.action === "reload") {
      window.location.reload();
    } else if (event.action === "update") {
      if (event.ext === ".css") handleCSSUpdate(event.pathname);
      else window.location.reload();
    }
  };
}

export function setStyles(list: string[]) {
  if (!isBrowser()) return;
  list.forEach((elem) => handleCSSUpdate(elem));
}

export function start() {
  if (!isBrowser()) return;
  setEventListeners();
  mountToast();
  // @ts-ignore
  if (window.mode !== "prod") {
    if (window.location.protocol === "http:") sync();
  }
}
