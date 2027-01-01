import Ura, { useApi, useState } from "ura";
import { Button, Input, Modal } from "@/ura/ui/kit";

function Demo() {
  const { value: n, set } = useState(0);
  const { value: open, set: setOpen } = useState(false);
  const { value: text, set: setText } = useState("a");
  return Ura.e(
    "div",
    { className: "kit-demo" },
    Ura.e(Button, { className: "kit-solid", variant: "solid" }, "solid"),
    Ura.e(Button, { className: "kit-soft", variant: "soft" }, "soft"),
    Ura.e(Button, { className: "kit-outline", variant: "outline" }, "outline"),
    Ura.e(
      "button",
      { className: "kit-inc", onclick: () => set(n() + 1) },
      String(n()),
    ),
    Ura.e(Ura.if, { cond: n() > 0 }, Ura.e("span", { className: "kit-if" }, "shown")),
    Ura.e(
      Ura.loop,
      { on: ["x", "y"] },
      (item: string) => Ura.e("i", { className: "kit-loop", key: item }, item),
    ),
    Ura.e(Input, {
      className: "kit-input",
      value: text(),
      onChange: setText,
    }),
    Ura.e("button", { className: "kit-open", onclick: () => setOpen(true) }, "open"),
    Ura.e(
      Modal,
      { open: open(), onClose: () => setOpen(false) },
      Ura.e("button", { className: "kit-close", onclick: () => setOpen(false) }, "close"),
    ),
  );
}

export default async function test() {
  const root = document.getElementById("root");
  if (!root) throw new Error("missing root");
  root.innerHTML = "";
  Ura.display(Ura.e(Demo, {}));

  if (!document.querySelector(".kit-solid") || !document.querySelector(".kit-soft") || !document.querySelector(".kit-outline")) {
    throw new Error("Button variants did not mount");
  }

  (document.querySelector(".kit-inc") as HTMLButtonElement).click();
  await Promise.resolve();
  if (!document.querySelector(".kit-if")) throw new Error("Ura.if did not mount");
  if (document.querySelectorAll(".kit-loop").length !== 2) throw new Error("Ura.loop did not mount");

  const input = document.querySelector(".kit-input") as HTMLInputElement;
  input.value = "b";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await Promise.resolve();
  if ((document.querySelector(".kit-input") as HTMLInputElement).value !== "b") {
    throw new Error("controlled Input did not update");
  }

  (document.querySelector(".kit-open") as HTMLButtonElement).click();
  await Promise.resolve();
  if (!document.querySelector(".ura-modal")) throw new Error("Modal did not open");
  const escape = new window.Event("keydown");
  (escape as any).key = "Escape";
  document.dispatchEvent(escape);
  await Promise.resolve();
  if (document.querySelector(".ura-modal")) throw new Error("Modal did not close on Escape");

  let threw = false;
  try {
    Ura.e("ura-if", { cond: true }, "nope");
  } catch {
    threw = true;
  }
  const leftover = Ura.e("ura-if", { cond: true }, "legacy");
  if (leftover && leftover.nodeType === 1 && leftover.localName === "ura-if") {
    // old string tag now creates a host element instead of a directive
  } else if (!threw && Array.isArray(leftover)) {
    throw new Error("ura-if still works as a directive");
  }

  const api = useApi;
  if (typeof api !== "function") throw new Error("useApi is missing");
}
