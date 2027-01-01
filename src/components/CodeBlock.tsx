import Ura, { useI18n, useState } from "ura";
import { Icon } from "@/ura/ui/kit";

const KEYWORDS = new Set([
  "function",
  "const",
  "return",
  "let",
  "var",
  "if",
  "else",
  "import",
  "from",
  "export",
  "default",
]);

function paint(line: string) {
  const parts: any[] = [];
  const pattern =
    /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d+\b)|(\b[A-Za-z_][\w]*\b)|([{}()[\],.;:=<>+\-*/!?]+)|(\s+)|(.)/g;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = pattern.exec(line))) {
    const [text, comment, string, number, word, punct, space] = match;
    let kind = "txt";
    if (comment) kind = "cm";
    else if (string) kind = "str";
    else if (number) kind = "num";
    else if (word) kind = KEYWORDS.has(word) ? "kw" : /^[A-Z]/.test(word) ? "fn" : "id";
    else if (punct) kind = "op";
    else if (space) kind = "sp";
    parts.push(
      <span class={`tok tok-${kind}`} key={String(key++)}>
        {text}
      </span>,
    );
  }
  return parts;
}

function CodeBlock(props: any) {
  const { value: copied, set: setCopied } = useState(false);
  const { t } = useI18n();
  const kind = props.kind === "term" ? "term" : "code";
  const lines = String(props.code || "").replace(/\n$/, "").split("\n");

  const copy = () => {
    navigator.clipboard?.writeText(props.code)?.catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <figure class={`code-pane is-${kind}`}>
      <header>
        <span class="code-dots" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>
        <strong>{props.label || t("code.terminal")}</strong>
        <button type="button" class="code-copy" onclick={copy}>
          <Icon name={copied() ? "Check" : "Copy"} />
          {copied() ? t("code.copied") : t("code.copy")}
        </button>
      </header>
      <pre>
        <Ura.loop on={lines}>
          {(line: string, index: number) => (
            <div class="code-line" key={String(index)}>
              <Ura.if cond={kind === "code"}>
                <span class="code-no">{index + 1}</span>
              </Ura.if>
              <Ura.else>
                <span class="code-prompt">$</span>
              </Ura.else>
              <code>{kind === "term" ? line : paint(line)}</code>
            </div>
          )}
        </Ura.loop>
      </pre>
    </figure>
  );
}

export default CodeBlock;
