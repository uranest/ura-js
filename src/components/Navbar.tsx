import Ura, { useI18n, useNavigate } from "ura";
import { Button, Icon, Navbar as Bar } from "@/ura/ui/kit";

const GITHUB = "https://github.com/mohammedhrima/UraJS";

function Navbar() {
  const { navigate } = useNavigate();
  const { t, lang, setLang } = useI18n();

  return (
    <Bar
      brand={
        <span class="brand-lockup">
          <span class="brand-mark" aria-hidden="true"></span>
          <span>UraJS</span>
        </span>
      }
      onBrand={() => navigate("/home")}
    >
      <div class="lang-pills" role="group" aria-label={t("nav.switchTo")}>
        <button type="button" class={lang() === "fr" ? "is-on" : ""} onclick={() => setLang("fr")}>
          FR
        </button>
        <button type="button" class={lang() === "en" ? "is-on" : ""} onclick={() => setLang("en")}>
          EN
        </button>
      </div>
      <Button as="a" variant="ghost" href={GITHUB} target="_blank" start={<Icon name="Github" />}>
        {t("nav.github")}
      </Button>
    </Bar>
  );
}

export default Navbar;
