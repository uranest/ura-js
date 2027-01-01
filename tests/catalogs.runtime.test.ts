import { join } from "node:path";
import { pathToFileURL } from "node:url";

function keys(tree: unknown, prefix = ""): string[] {
  if (!tree || typeof tree !== "object") return prefix ? [prefix] : [];
  return Object.keys(tree as object).flatMap((key) =>
    keys((tree as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key),
  );
}

export default async function test() {
  const en = (await import(pathToFileURL(join(process.cwd(), "out", "i18n", "en.js")).href)).default;
  const fr = (await import(pathToFileURL(join(process.cwd(), "out", "i18n", "fr.js")).href)).default;
  const enKeys = keys(en).sort();
  const frKeys = keys(fr).sort();
  if (enKeys.join("\n") !== frKeys.join("\n")) {
    throw new Error("FR and EN catalogs do not have the same keys");
  }
}
