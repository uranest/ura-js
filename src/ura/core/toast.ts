import { isBrowser } from "./dom.js";
import { blankFrame, rebindFrames, runFrame, unmountFrame, useState } from "./view.js";
import { e } from "./view.js";
import type { Frame } from "./types.js";

const hostStyle = {
  position: "fixed",
  right: "20px",
  bottom: "20px",
  zIndex: 9999,
  pointerEvents: "none",
};

const toastStyle = {
  pointerEvents: "auto",
  maxWidth: "min(360px, calc(100vw - 40px))",
  padding: "12px 14px",
  borderRadius: "10px",
  background: "#1b2430",
  color: "#fff",
  boxShadow: "0 10px 30px rgba(0,0,0,.18)",
  cursor: "pointer",
  font: "500 14px/1.4 Inter, system-ui, sans-serif",
};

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
          style: toastStyle,
          onclick: () => {
            if (push) push("");
          },
        },
        message(),
      )
    : null;
  return e("div", { className: "ura-toast-host", style: hostStyle }, body);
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
