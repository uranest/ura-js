import { isBrowser } from "./dom.js";
import {
  blankFrame,
  currentFrame,
  e,
  hold,
  nextSlot,
  rebindFrames,
  runFrame,
  unmountFrame,
  useState,
} from "./view.js";
import type { Frame } from "./view.js";

// --- form.ts ---
export type FieldType = "text" | "email" | "password" | "number" | "checkbox" | "select" | "date" | "textarea" | "file";

export type FieldOption = string | { value: string; label: string };

export type FieldSpec<T = any> = {
  type: FieldType;
  value: T;
  required?: boolean;
  options?: FieldOption[];
};

export type FormFields<S extends Record<string, FieldSpec>> = {
  [K in keyof S]: {
    type: S[K]["type"];
    required: boolean;
    options: FieldOption[];
    value: () => S[K]["value"];
    set: (next: S[K]["value"]) => void;
  };
};

export type FormValues<S extends Record<string, FieldSpec>> = {
  [K in keyof S]: S[K]["value"];
};

export type FormErrors<S extends Record<string, FieldSpec>> = Partial<Record<keyof S & string, string>>;

function initialValues<S extends Record<string, FieldSpec>>(spec: S): FormValues<S> {
  const values = {} as FormValues<S>;
  for (const name of Object.keys(spec) as (keyof S & string)[]) {
    values[name] = spec[name].value;
  }
  return values;
}

function empty(value: unknown) {
  if (typeof value === "boolean") return !value;
  if (typeof value === "number") return Number.isNaN(value);
  if (typeof File !== "undefined" && value instanceof File) return false;
  return String(value ?? "").trim() === "";
}

export function useForm<S extends Record<string, FieldSpec>>(spec: S) {
  const initial = initialValues(spec);
  const { value: values, set: setValues } = useState(initial) as {
    value: () => FormValues<S>;
    set: (next: FormValues<S>) => void;
  };
  const { value: errors, set: setErrors } = useState({}) as {
    value: () => FormErrors<S>;
    set: (next: FormErrors<S>) => void;
  };

  const set = (name: keyof S & string, next: S[typeof name]["value"]) => {
    setValues({ ...values(), [name]: next });
  };

  const form = {} as FormFields<S>;
  for (const name of Object.keys(spec) as (keyof S & string)[]) {
    const field = spec[name];
    form[name] = {
      type: field.type,
      required: !!field.required,
      options: field.options || [],
      value: () => values()[name],
      set: (next) => set(name, next),
    };
  }

  const check = () => {
    const next: FormErrors<S> = {};
    for (const name of Object.keys(spec) as (keyof S & string)[]) {
      if (spec[name].required && empty(values()[name])) next[name] = "required";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (onValid: (fields: FormValues<S>) => any) => (event?: Event) => {
    event?.preventDefault?.();
    if (!check()) return;
    return onValid(values());
  };

  const reset = (next: FormValues<S> = initial) => {
    setValues({ ...next });
    setErrors({});
  };

  return { form, values, errors, set, submit, reset };
}

// --- field.ts ---
type BoundField = {
  type: string;
  value: () => any;
  set: (next: any) => void;
  options?: FieldOption[];
};

function optionValue(option: FieldOption) {
  return typeof option === "string" ? option : option.value;
}

function optionLabel(option: FieldOption) {
  return typeof option === "string" ? option : option.label;
}

function fieldClass(kind: string, extra: { class?: string; className?: string }) {
  return [kind, extra.class, extra.className].filter(Boolean).join(" ");
}

export function Field(props: { of: BoundField; [key: string]: any }) {
  const field = props.of;
  const extra = { ...props };
  delete extra.of;

  if (field.type === "select") {
    return e(
      "select",
      {
        ...extra,
        class: fieldClass("ura-input", extra),
        value: field.value() ?? "",
        oninput: (event: Event) => field.set((event.target as HTMLSelectElement).value),
      },
      (field.options || []).map((option) =>
        e("option", { value: optionValue(option) }, optionLabel(option)),
      ),
    );
  }

  if (field.type === "textarea") {
    return e("textarea", {
      ...extra,
      class: fieldClass("ura-textarea", extra),
      value: field.value() ?? "",
      oninput: (event: Event) => field.set((event.target as HTMLTextAreaElement).value),
    });
  }

  if (field.type === "file") {
    return e("input", {
      ...extra,
      type: "file",
      oninput: (event: Event) => {
        const files = (event.target as HTMLInputElement).files;
        field.set(files && files[0] ? files[0] : null);
      },
    });
  }

  if (field.type === "checkbox") {
    return e("input", {
      ...extra,
      class: fieldClass("ura-checkbox", extra),
      type: "checkbox",
      checked: !!field.value(),
      oninput: (event: Event) => field.set((event.target as HTMLInputElement).checked),
    });
  }

  return e("input", {
    ...extra,
    class: fieldClass("ura-input", extra),
    type: field.type || "text",
    value: field.value() ?? "",
    oninput: (event: Event) => {
      const raw = (event.target as HTMLInputElement).value;
      field.set(field.type === "number" ? Number(raw) : raw);
    },
  });
}

// --- cookies.ts ---
// Non-session preferences only. Session tokens stay HttpOnly: the browser
// sends them, and JS must not read or write them through document.cookie.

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

// --- toast.ts ---
let toastFrame: Frame | null = null;
let push: ((text: string) => void) | null = null;
let timer = 0;

function ToastHost() {
  const { value: message, set: setMessage } = useState("");
  push = (text: string) => {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    setMessage(text);
    if (text && isBrowser()) {
      timer = window.setTimeout(() => setMessage(""), 4200);
    }
  };
  const body = message()
    ? e(
        "div",
        {
          className: "ura-toast",
          role: "status",
          onclick: () => {
            if (push) push("");
          },
        },
        message(),
      )
    : null;
  return e("div", { className: "ura-toast-host" }, body);
}

export function mountToast() {
  if (!isBrowser() || toastFrame) return;
  toastFrame = blankFrame(ToastHost);
  const nodes = runFrame(toastFrame, {}, null);
  for (const node of nodes) document.body.appendChild(node);
  rebindFrames(document.body);
}

export function resetToast() {
  if (timer) {
    clearTimeout(timer);
    timer = 0;
  }
  if (toastFrame) {
    unmountFrame(toastFrame);
    for (const node of toastFrame.nodes) node.parentNode?.removeChild(node);
  }
  toastFrame = null;
  push = null;
}

function show(text: string) {
  if (push) push(text);
}

export function useToast() {
  return { toast: show };
}

// --- motion.ts ---
let cursorWired = false;
let observer: IntersectionObserver | null = null;
const seen = new WeakSet<Element>();

function reveal(el: Element) {
  el.classList.add("in");
}

export function useMotion() {
  const { value: ready, set } = useState(false);

  const start = () => {
    if (typeof window === "undefined") return;
    if (!cursorWired) {
      cursorWired = true;
      const root = document.documentElement;
      window.addEventListener("pointermove", (event) => {
        root.style.setProperty("--mx", event.clientX + "px");
        root.style.setProperty("--my", event.clientY + "px");
      });
    }
    const targets = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      targets.forEach(reveal);
      set(true);
      return;
    }
    if (!observer) {
      observer = new IntersectionObserver(
        (entries, obs) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              reveal(entry.target);
              obs.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
      );
    }
    targets.forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      observer!.observe(el);
    });
    set(true);
  };

  return { ready, start };
}

// --- i18n.ts ---
export type Messages = { [key: string]: string | Messages };

const LANG_KEY = "lang";
const catalogs: { [lang: string]: Messages } = {
  fr: {
    ura: {
      notFound: "Page introuvable",
      noRoute: "Aucune route ne correspond à",
      backHome: "Retour à l'accueil",
    },
  },
  en: {
    ura: {
      notFound: "Page not found",
      noRoute: "No route matches",
      backHome: "Back home",
    },
  },
};

let lang = "fr";
const listeners = new Set<() => void>();

function canStore() {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
}

function applyLang() {
  if (typeof document === "undefined" || !document.documentElement) return;
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll("[data-i18n]")) {
    const key = node.getAttribute("data-i18n");
    if (!key) continue;
    const next = t(key);
    if (next !== key) node.textContent = next;
  }
}

function readStored() {
  if (!canStore()) return null;
  try {
    return localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

function writeStored(next: string) {
  if (!canStore()) return;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* quota or private mode */
  }
}

function lookup(tree: Messages | undefined, key: string): string | undefined {
  if (!tree) return undefined;
  let cur: string | Messages | undefined = tree;
  for (const part of key.split(".")) {
    if (!cur || typeof cur === "string") return undefined;
    cur = cur[part];
  }
  return typeof cur === "string" ? cur : undefined;
}

function merge(into: Messages, extra: Messages) {
  for (const key of Object.keys(extra)) {
    const value = extra[key];
    if (value && typeof value === "object") {
      const slot = into[key];
      into[key] =
        slot && typeof slot === "object"
          ? merge({ ...(slot as Messages) }, value)
          : merge({}, value);
    } else {
      into[key] = value;
    }
  }
  return into;
}

function notify() {
  for (const listener of listeners) listener();
}

export function getLang() {
  return lang;
}

export function t(key: string): string {
  if (!key) return "";
  return lookup(catalogs[lang], key) ?? key;
}

export function setMessages(next: { [lang: string]: Messages }) {
  for (const code of Object.keys(next)) {
    catalogs[code] = merge(catalogs[code] ? { ...catalogs[code] } : {}, next[code]);
  }
}

export function setLang(next: string) {
  if (!next || next === lang) {
    applyLang();
    return;
  }
  if (!catalogs[next]) return;
  lang = next;
  writeStored(next);
  applyLang();
  notify();
}

export function initI18n() {
  const stored = readStored();
  if (stored && catalogs[stored]) lang = stored;
  else lang = "fr";
  applyLang();
}

// --- scroll.ts ---
export type ScrollTarget = string | Element | Window | Document | null | undefined;

export type ScrollOptions = {
  to?: ScrollTarget;
  target?: ScrollTarget;
  container?: ScrollTarget;
  x?: number;
  y?: number;
  left?: number;
  top?: number;
  smooth?: boolean;
  behavior?: ScrollBehavior;
  block?: ScrollLogicalPosition;
  inline?: ScrollLogicalPosition;
  offset?: number;
};

function scrollNode(target: ScrollTarget): Element | Window | null {
  if (typeof window === "undefined" || target == null) return null;
  if (target === window || target === document) return window;
  if (typeof target === "string") return document.querySelector(target);
  return target as Element;
}

function scrollBehavior(options: ScrollOptions): ScrollBehavior {
  if (options.behavior) return options.behavior;
  if (options.smooth === false) return "auto";
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return "auto";
  }
  return "smooth";
}

function isScrollTarget(value: unknown): value is ScrollTarget {
  if (typeof value === "string" || value == null) return true;
  if (typeof value !== "object") return false;
  return value === window || value === document || "nodeType" in (value as object);
}

export function useScroll(defaults: ScrollOptions = {}) {
  const resolve = (options?: ScrollOptions | ScrollTarget): ScrollOptions => {
    if (options == null) return { ...defaults };
    if (isScrollTarget(options) && (typeof options === "string" || typeof options === "object")) {
      if (typeof options === "string" || options === window || options === document || "nodeType" in options) {
        return { ...defaults, to: options };
      }
    }
    return { ...defaults, ...(options as ScrollOptions) };
  };

  const scroll = (options?: ScrollOptions | ScrollTarget) => {
    if (typeof window === "undefined") return;
    const opts = resolve(options);
    const behavior = scrollBehavior(opts);
    const container = scrollNode(opts.container) || window;
    const node = scrollNode(opts.to ?? opts.target);

    if (node && node !== window) {
      const el = node as Element;
      if (opts.offset) {
        const box = el.getBoundingClientRect();
        const base = container === window ? window.scrollY : (container as Element).scrollTop;
        const top = box.top + base - opts.offset;
        if (container === window) window.scrollTo({ top, left: opts.x ?? opts.left ?? window.scrollX, behavior });
        else (container as Element).scrollTo({ top, left: opts.x ?? opts.left ?? (container as Element).scrollLeft, behavior });
        return;
      }
      el.scrollIntoView({
        behavior,
        block: opts.block || "start",
        inline: opts.inline || "nearest",
      });
      return;
    }

    const left = opts.x ?? opts.left ?? 0;
    const top = opts.y ?? opts.top ?? 0;
    if (container === window) window.scrollTo({ left, top, behavior });
    else (container as Element).scrollTo({ left, top, behavior });
  };

  return {
    scroll,
    to: (target: ScrollTarget, options?: ScrollOptions) => scroll({ ...(options || {}), to: target }),
    top: (options?: ScrollOptions) => scroll({ ...(options || {}), y: 0 }),
    by: (delta: { x?: number; y?: number } = {}, options?: ScrollOptions) => {
      if (typeof window === "undefined") return;
      const opts = resolve(options);
      const behavior = scrollBehavior(opts);
      const container = scrollNode(opts.container) || window;
      const left = delta.x ?? 0;
      const top = delta.y ?? 0;
      if (container === window) window.scrollBy({ left, top, behavior });
      else (container as Element).scrollBy({ left, top, behavior });
    },
  };
}

export function useI18n() {
  const { value, set } = useState(lang);
  const { frame, index } = nextSlot();
  if (frame.states[index] === undefined) {
    frame.states[index] = true;
    const listener = () => set(lang);
    listeners.add(listener);
    hold(currentFrame(), () => listeners.delete(listener));
  }
  return {
    t,
    lang: value,
    setLang,
  };
}

initI18n();
