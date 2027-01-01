import { extname } from "node:path";
import {
  broadcast,
  closeServer,
  config,
  createServer,
  createWatcher,
  emptyDir,
  ensureDirs,
  exists,
  handleCopy,
  handleDelete,
  handleTailwind,
  isConfigComplete,
  isDir,
  loadConfig,
  outKeyForSource,
  output,
  pruneClientOut,
  resetSsrCache,
  resetTranspileCache,
  seedIndex,
  served,
  source,
  startTypecheck,
  syncEntry,
  updateRoutes,
  ura,
  writeShell,
  type Watcher,
} from "../core/index.ts";
import type { ChildProcess } from "node:child_process";

const isPage = (abs: string) => /(^|[/\\])page\.(jsx|tsx|js|ts)$/.test(abs);

let watcher: Watcher | null = null;
let tsc: ChildProcess | null = null;

async function flush(batch: string[]) {
  let structural = false;
  let reload = false;
  const cssUpdates: string[] = [];

  for (const abs of batch) {
    try {
      if (!exists(abs)) {
        await handleDelete(abs);
        served.delete(outKeyForSource(abs));
        if (isPage(abs) || !extname(abs)) structural = true;
        else reload = true;
        continue;
      }
      if (isDir(abs)) {
        await handleCopy(abs);
        seedIndex();
        structural = true;
        continue;
      }
      await handleCopy(abs);
      served.add(outKeyForSource(abs));
      const ext = extname(abs);
      if (ext === ".css" || ext === ".scss")
        cssUpdates.push(outKeyForSource(abs));
      else if (isPage(abs)) structural = true;
      else reload = true;
    } catch (error) {
      ura.error("watch:", (error as Error).message);
    }
  }

  if (structural) {
    updateRoutes();
    syncEntry();
    resetSsrCache();
    broadcast({ action: "reload" });
  } else if (reload) {
    resetSsrCache();
    broadcast({ action: "reload" });
  } else {
    for (const css of cssUpdates)
      broadcast({ action: "update", ext: ".css", pathname: css });
  }
}

function shutdown() {
  tsc?.kill();
  watcher?.close();
  closeServer();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

(async () => {
  ensureDirs();
  loadConfig();
  if (!isConfigComplete())
    ura.warn("config incomplete — run `npm run config`");

  emptyDir(output);
  if (config.dirRouting === "enable") {
    updateRoutes();
  }
  resetTranspileCache();
  await handleCopy(source);
  writeShell("dev");
  pruneClientOut();
  if (config.dirRouting === "enable") {
    updateRoutes();
    syncEntry();
  }
  await handleTailwind();
  seedIndex();
  tsc = startTypecheck();
  createServer(config.port ?? 17000);
  watcher = createWatcher(source, (batch) => void flush(batch));
})();
