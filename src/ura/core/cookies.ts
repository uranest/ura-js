import { useState } from "./view.js";

function cookieText() {
  if (typeof document === "undefined") return "";
  if (typeof document.cookie !== "string") return "";
  return document.cookie;
}

function canUseCookie() {
  return typeof document !== "undefined" && typeof document.cookie === "string";
}

export function getCookie(name: string) {
  const jar = cookieText();
  if (!jar) return null;
  for (const part of jar.split(";")) {
    const i = part.indexOf("=");
    if (part.slice(0, i).trim() === name)
      return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export function setCookie(name: string, value: string, days = 365) {
  if (!canUseCookie()) return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${expires}`;
}

export function rmCookie(name: string, path = "/", domain?: string) {
  if (!canUseCookie()) return;
  const base = `${name}=; path=${path}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  document.cookie = domain
    ? `${name}=; path=${path}; domain=${domain}; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    : base;
}

export function useCookie(name: string) {
  const { value, set: setValue } = useState(getCookie(name));
  const set = (next: string, days = 365) => {
    setCookie(name, next, days);
    setValue(next);
  };
  const remove = (path = "/", domain?: string) => {
    rmCookie(name, path, domain);
    setValue(null);
  };
  return { value, set, remove };
}
