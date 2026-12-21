import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { output } from "./paths.ts";
import { listRoutes } from "./routes.ts";
import { renderDocument } from "./ssr.ts";
import { ura } from "./logger.ts";

function writeHtml(route: string, html: string) {
  const file =
    route === "/"
      ? join(output, "index.html")
      : join(output, route.slice(1), "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

export async function prerender() {
  const routes = listRoutes();
  const pages = new Set<string>(["/"]);
  for (const route of routes) {
    if (route.includes(":")) continue;
    pages.add(route);
  }
  for (const route of pages) {
    const html = await renderDocument(route);
    writeHtml(route, html);
    ura.log("prerender:", route);
  }
}
