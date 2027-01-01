import { readFileSync } from "node:fs";
import { join } from "node:path";

export default async function test() {
  const entry = readFileSync(join(process.cwd(), ".ura", "main.js"), "utf8");
  if (/^import \* as /m.test(entry)) {
    throw new Error("entry still statically imports pages");
  }
  if (!entry.includes("import(")) {
    throw new Error("entry does not lazy-load pages");
  }
}
