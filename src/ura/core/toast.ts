import { isBrowser } from "./dom.js";
import { blankFrame, rebindFrames, runFrame, State } from "./view.js";
import { e } from "./view.js";
import type { Frame } from "./types.js";

const STYLE_ID = "ura-toast-style";

let toastFrame: Frame | null = null;
let push: ((text: string) => void) | null = null;
let timer = 0;

function paint() {
  if (!isBrowser() || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent =
    ":where(.ura-toast-host){position:fixed;right:20px;bottom:20px;z-index:9999;pointer-events:none}" +
    ":where(.ura-toast){pointer-events:auto;max-width:min(360px,calc(100vw - 40px));padding:12px 14px;border-radius:10px;background:#1b2430;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.18);cursor:pointer;font:500 14px/1.4 Inter,system-ui,sans-serif}";
  document.head.appendChild(style);
}

function ToastHost() {
  const [message, setMessage] = State("");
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
  paint();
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
    for (const node of toastFrame.nodes) node.parentNode?.removeChild(node);
  }
  toastFrame = null;
  push = null;
}

function show(text: string) {
  if (push) push(text);
}

export function useToast() {
  return show;
}
