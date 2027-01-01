import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const genFile = join(dirname(fileURLToPath(import.meta.url)), "../../out/.ssr-gen");

function readGen() {
  try {
    return readFileSync(genFile, "utf8").trim();
  } catch {
    return "";
  }
}

function withGen(url) {
  const gen = readGen();
  if (!gen || !url.startsWith("file:") || !url.includes("/out/")) return url;
  if (url.includes("ssrgen=")) return url;
  return url + (url.includes("?") ? "&" : "?") + "ssrgen=" + gen;
}

function outFile(specifier) {
  const code = process.env.URA_CODE;
  if (!code) throw new Error("URA_CODE is not set");
  const out = join(dirname(code), "..");
  let file = join(out, specifier.slice(2));
  if (!existsSync(file) && existsSync(file + ".js")) file += ".js";
  if (!existsSync(file) && existsSync(join(file, "index.js"))) file = join(file, "index.js");
  return file;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "ura") {
    const code = process.env.URA_CODE;
    if (!code) throw new Error("URA_CODE is not set");
    return { shortCircuit: true, url: withGen(pathToFileURL(code).href) };
  }
  if (specifier.startsWith("@/")) {
    return { shortCircuit: true, url: withGen(pathToFileURL(outFile(specifier)).href) };
  }
  const resolved = await nextResolve(specifier, context);
  const url = withGen(resolved.url);
  if (url === resolved.url) return resolved;
  return { ...resolved, shortCircuit: true, url };
}
