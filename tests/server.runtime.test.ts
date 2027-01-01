import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export default async function test() {
  const home = readFileSync(join(process.cwd(), "out", "pages", "home", "page.js"), "utf8");
  if (home.includes("serverNote") || home.includes("ssr-note")) {
    throw new Error("client home still carries the server-only note");
  }
  if (!home.includes("Ura.server")) {
    throw new Error("client home is missing the server island placeholder");
  }
  const island = join(process.cwd(), "out", ".ura", "islands", "pages-home-page-tsx-0.js");
  if (!existsSync(island)) {
    throw new Error("server islands were not extracted");
  }
  const islandSrc = readFileSync(island, "utf8");
  if (!islandSrc.includes("home.ssrNote") && !islandSrc.includes("Rendered on the server") && !islandSrc.includes("Rendu côté serveur")) {
    throw new Error("server island lost the same-file helper");
  }
}
