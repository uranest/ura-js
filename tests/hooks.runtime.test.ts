import Ura, {
  Field,
  createContext,
  createStore,
  useContext,
  useForm,
  useState,
  useStore,
} from "ura";

function Counter() {
  const { value: count, set: setCount } = useState(1);
  return Ura.e(
    "button",
    { className: "hook-count", onclick: () => setCount(count() + 1) },
    String(count()),
  );
}

const Theme = createContext("light");

function ThemeLabel() {
  const { value } = useContext(Theme);
  return Ura.e("span", { className: "hook-theme" }, value);
}

const session = createStore({ name: "guest" });

function SessionName() {
  const { state } = useStore(session);
  return Ura.e("span", { className: "hook-store" }, state().name);
}

function LoginForm() {
  const { form, submit, errors } = useForm({
    email: { type: "email", value: "", required: true },
  });
  return Ura.e(
    "form",
    {
      className: "hook-form",
      onsubmit: submit(() => {}),
    },
    Ura.e(Field, { of: form.email, className: "hook-email" }),
    Ura.e("span", { className: "hook-error" }, errors().email || ""),
    Ura.e("button", { type: "submit" }, "Save"),
  );
}

let cleaned = 0;

function Timer() {
  const { value: on, set: setOn } = useState(true);
  return Ura.e(
    "div",
    { className: "hook-timer" },
    on()
      ? Ura.e(Ura.exec, {
          call: () => () => {
            cleaned += 1;
          },
        })
      : null,
    Ura.e("button", { className: "hook-timer-off", onclick: () => setOn(false) }, "off"),
  );
}

export default async function test() {
  const root = document.getElementById("root");
  if (!root) throw new Error("missing root");
  root.innerHTML = "";
  cleaned = 0;
  Ura.display([
    Ura.e(Counter, {}),
    Ura.e(Theme, { value: "dark" }, Ura.e(ThemeLabel, {})),
    Ura.e(SessionName, {}),
    Ura.e(LoginForm, {}),
    Ura.e(Timer, {}),
  ]);

  const button = document.querySelector(".hook-count") as HTMLButtonElement;
  button.click();
  await Promise.resolve();
  if (document.querySelector(".hook-count")?.textContent !== "2") {
    throw new Error("useState did not update after click");
  }
  if (document.querySelector(".hook-theme")?.textContent !== "dark") {
    throw new Error("useContext did not read the context value");
  }

  session.set({ name: "ada" });
  await Promise.resolve();
  if (document.querySelector(".hook-store")?.textContent !== "ada") {
    throw new Error("useStore did not follow the store");
  }

  const form = document.querySelector(".hook-form") as HTMLFormElement;
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await Promise.resolve();
  if (document.querySelector(".hook-error")?.textContent !== "required") {
    throw new Error("useForm did not show the validation error");
  }

  (document.querySelector(".hook-timer-off") as HTMLButtonElement).click();
  await Promise.resolve();
  if (cleaned !== 1) {
    throw new Error("exec cleanup did not run when the exec left");
  }
}
