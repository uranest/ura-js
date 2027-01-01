import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  at,
  config,
  createFile,
  ensureConfig,
  ensureDirs,
  generateComponent,
  generateStyle,
  list,
  names,
  pagesDir,
  source,
  updateRoutes,
  ura,
} from "../core/index.ts";

export function createComponent(name: string): { ok: boolean; error?: string } {
  if (!/^[a-zA-Z0-9_\-/]+$/.test(name)) {
    ura.error(`invalid component name: ${name}`);
    return { ok: false, error: "invalid component name" };
  }
  const ext = config.typescript === "enable" ? "tsx" : "jsx";
  const styleExt = config.styling === "SCSS" ? "scss" : "css";
  const withCss = config.styling !== "Tailwind CSS";

  if (name.includes("/")) {
    const parts = name.split("/").filter(Boolean);
    const comp = parts.pop() as string;
    const routePath = parts.join("/");
    createFile(
      at(pagesDir, routePath, "components", `${comp}.${ext}`),
      generateComponent(comp),
    );
    if (withCss)
      createFile(
        at(pagesDir, routePath, "components", `${comp}.${styleExt}`),
        generateStyle(comp, "component"),
      );
  } else {
    createFile(
      at(source, "components", `${name}.${ext}`),
      generateComponent(name),
    );
    if (withCss)
      createFile(
        at(source, "components", `${name}.${styleExt}`),
        generateStyle(name, "component"),
      );
  }
  updateRoutes();
  return { ok: true };
}

// Global components (scope "") plus route-scoped ones under src/pages/<route>/components.
export function listComponents(): { name: string; scope: string }[] {
  const out: { name: string; scope: string }[] = [];
  const isComp = (f: string) => /\.(tsx|ts|jsx|js)$/.test(f);
  const strip = (f: string) => f.replace(/\.[^.]+$/, "");

  const gdir = at(source, "components");
  for (const f of names(gdir, { skipDot: true }))
    if (isComp(f)) out.push({ name: strip(f), scope: "" });

  const walk = (dir: string, rel: string) => {
    for (const entry of list(dir, { skipDot: true })) {
      if (!entry.isDirectory()) continue;
      if (entry.name === "components") {
        for (const f of names(at(dir, "components"), { skipDot: true }))
          if (isComp(f)) out.push({ name: strip(f), scope: rel });
      } else {
        walk(at(dir, entry.name), rel ? rel + "/" + entry.name : entry.name);
      }
    }
  };
  walk(pagesDir, "");
  return out;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  (async () => {
    const names = process.argv.slice(2);
    if (!names.length) {
      ura.error("usage: npm run comp <Name | route/Name> [more...]");
      process.exit(1);
    }
    ensureDirs();
    await ensureConfig();
    for (const name of names) createComponent(name);
  })();
}
