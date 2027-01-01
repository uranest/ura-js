import { join } from "node:path";
import { pathToFileURL } from "node:url";
import Ura from "ura";

export default async function test(page) {
  await page.open("/home");
  await page.see("Real DOM");
  const before = await page.text(".patch-tile.is-picked .tile-n");
  await page.click(".patch-run");
  const after = await page.text(".patch-tile.is-picked .tile-n");
  if (Number(after) !== Number(before) + 1) {
    throw new Error(`picked tile stayed at ${before} after patch`);
  }

  const root = document.getElementById("root");
  if (!root) throw new Error("missing #root");
  const html = root.innerHTML;
  Ura.resetRuntime();
  root.innerHTML = html;
  const router = await import(
    pathToFileURL(join(process.cwd(), "out", "ura", "core", "router.js")).href
  );
  await router.refresh();
  const start = await page.text(".patch-tile.is-picked .tile-n");
  await page.click(".patch-run");
  const hydrated = await page.text(".patch-tile.is-picked .tile-n");
  if (Number(hydrated) !== Number(start) + 1) {
    throw new Error(`hydrated tile stayed at ${start} after patch`);
  }
}
