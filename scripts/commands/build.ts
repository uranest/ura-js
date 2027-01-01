import {
  at,
  config,
  copy,
  copyDir,
  createFile,
  emptyDir,
  ensureConfig,
  ensureDirs,
  entryFile,
  exists,
  handleCopy,
  handleTailwind,
  list,
  outEntry,
  output,
  prerender,
  pruneClientOut,
  read,
  render,
  resetTranspileCache,
  resolveJs,
  rm,
  root,
  source,
  updateRoutes,
  ura,
  walkFiles,
  write,
  writeShell,
} from "../core/index.ts";

function finalizeHtml(transform: (html: string) => string) {
  for (const file of walkFiles(output, (name) => name.endsWith(".html"))) {
    write(file, transform(read(file)));
  }
}

function pruneBundledJs() {
  const keepRoot = new Set(
    list(output).filter((entry) => entry.isFile() && entry.name.endsWith(".js")).map((entry) => entry.name),
  );
  let removed = 0;
  const pruneDir = (dir: string) => {
    for (const entry of list(dir)) {
      const full = at(dir, entry.name);
      if (entry.isDirectory()) {
        pruneDir(full);
        if (exists(full) && list(full).length === 0) rm(full);
      } else if (entry.name.endsWith(".js")) {
        const atRoot = dir === output && keepRoot.has(entry.name);
        if (atRoot) continue;
        rm(full);
        removed++;
      }
    }
  };
  pruneDir(output);
  ura.log(
    `pruned ${removed} bundled .js file${removed === 1 ? "" : "s"} (client uses app.js and split chunks)`,
  );
}

async function optimize() {
  try {
    const esbuild = await import("esbuild");
    await esbuild.build({
      entryPoints: [outEntry],
      bundle: true,
      minify: true,
      splitting: true,
      format: "esm",
      outdir: output,
      entryNames: "app",
      chunkNames: "chunk-[name]-[hash]",
      alias: { ura: at(output, "ura", "code.js") },
      plugins: [
        {
          name: "at-alias",
          setup(build) {
            build.onResolve({ filter: /^@\// }, (args) => {
              return { path: resolveJs(output, args.path.slice(2)) || at(output, args.path.slice(2)) };
            });
          },
        },
      ],
      logLevel: "silent",
    });
    finalizeHtml((html) =>
      html
        .replace("/.ura/main.js", "/app.js")
        .replace(/[ \t]*<script type="importmap">[\s\S]*?<\/script>\s*/, ""),
    );
    pruneBundledJs();
    ura.log("optimized: bundled + minified → out/app.js");
  } catch (error) {
    ura.error(
      "optimize failed (run `npm i esbuild`):",
      (error as Error).message,
    );
    throw error;
  }
}

(async () => {
  ensureDirs();
  await ensureConfig();
  const port = config.port ?? 17000;
  const wantOptimize = process.argv.includes("--optimize");

  emptyDir(output);
  updateRoutes();
  resetTranspileCache();
  await handleCopy(source);
  writeShell("prod");
  pruneClientOut();
  updateRoutes();
  copy(entryFile, outEntry);
  await handleTailwind();
  await prerender();
  finalizeHtml((html) =>
    html.replace(/window\.mode\s*=\s*["'][^"']*["']/, 'window.mode = "prod"'),
  );
  if (wantOptimize) await optimize();

  if (exists(root, "scripts", "templates", "docker", "nginx.conf.tpl")) {
    const docker = at(root, "docker");
    createFile(
      at(docker, "nginx", "nginx.conf"),
      render("docker/nginx.conf.tpl", { port }),
      true,
    );
    createFile(
      at(docker, "Dockerfile"),
      render("docker/Dockerfile.tpl", { port }),
      true,
    );
    createFile(
      at(docker, "docker-compose.yml"),
      render("docker/docker-compose.yml.tpl", { port }),
      true,
    );
    createFile(at(docker, "Makefile"), render("docker/Makefile.tpl"), true);

    rm(docker, "app");
    copyDir(output, at(docker, "app"));
    ura.log(
      `build complete → docker/ (port ${port}${wantOptimize ? ", optimized" : ""})`,
    );
  } else {
    ura.log(`build complete → out/ (port ${port}${wantOptimize ? ", optimized" : ""})`);
  }
})();
