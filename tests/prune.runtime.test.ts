import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export default async function test() {
  const kit = join(process.cwd(), "out", "ura", "ui", "kit.js");
  const theme = join(process.cwd(), "out", "ura", "ui", "styles", "theme.css");
  const shell = readFileSync(join(process.cwd(), "out", "index.html"), "utf8");
  if (!existsSync(kit)) throw new Error("kit.js missing from out");
  if (!existsSync(theme)) throw new Error("theme.css missing from out");
  if (!shell.includes('rel="stylesheet"') || !shell.includes("/ura/ui/styles/theme.css")) {
    throw new Error("HTML shell is missing stylesheet links");
  }
  if (!readFileSync(theme, "utf8").includes("--ura-scroll-thumb")) {
    throw new Error("theme.css is missing kit scrollbar tokens");
  }
}
