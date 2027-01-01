import { ensureConfig, ensureDirs } from "../core/index.ts";

(async () => {
  ensureDirs();
  await ensureConfig();
})();
