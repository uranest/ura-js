import Ura, { setMessages, useI18n } from "ura";

function Label() {
  const { t, lang, setLang } = useI18n();
  return Ura.e(
    "button",
    {
      className: "i18n-label",
      onclick: () => setLang(lang() === "fr" ? "en" : "fr"),
    },
    `${lang()}:${t("demo.hello")}:${t("demo.nest.ok")}:${t("demo.missing")}`,
  );
}

export default async function test() {
  setMessages({
    fr: { demo: { hello: "Bonjour", nest: { ok: "oui" } } },
    en: { demo: { hello: "Hello", nest: { ok: "yes" } } },
  });

  const root = document.getElementById("root");
  if (!root) throw new Error("missing root");
  root.innerHTML = "";
  Ura.display(Ura.e(Label, {}));
  const label = () => document.querySelector(".i18n-label")?.textContent || "";
  if (!label().startsWith("fr:Bonjour:oui:demo.missing")) {
    throw new Error("useI18n did not render French nested keys");
  }
  if (document.documentElement.lang !== "fr") throw new Error("document lang was not fr");

  (document.querySelector(".i18n-label") as HTMLButtonElement).click();
  await Promise.resolve();
  if (!label().startsWith("en:Hello:yes:demo.missing")) {
    throw new Error("useI18n did not switch to English");
  }
  if (document.documentElement.lang !== "en") throw new Error("document lang was not en");
  if (typeof localStorage !== "undefined" && localStorage.getItem("lang") !== "en") {
    throw new Error("language was not persisted");
  }
  if (typeof localStorage !== "undefined") {
    const keys = Object.keys(localStorage);
    if (keys.some((key) => key !== "lang")) throw new Error("i18n persisted more than language");
  }
}
