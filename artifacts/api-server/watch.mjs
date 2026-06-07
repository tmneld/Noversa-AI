import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { context as esbuildContext } from "esbuild";
import esbuildPluginPino from "esbuild-plugin-pino";
import { rm, readFile } from "node:fs/promises";
import { watch as fsWatch, existsSync } from "node:fs";
import { spawn } from "node:child_process";

globalThis.require = createRequire(import.meta.url);

const artifactDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(artifactDir, "dist");
const repoRoot = path.resolve(artifactDir, "../..");

function parseEnvFile(content) {
  const vars = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) vars[key] = value;
  }
  return vars;
}

// Priority-ordered list of env files: later entries override earlier ones.
// Populated by setupEnvWatchers() before watching begins.
const envWatchPaths = [];
const envFileCache = new Map();

async function readEnvFile(filePath) {
  try {
    const content = await readFile(filePath, "utf8");
    return parseEnvFile(content);
  } catch {
    return {};
  }
}

// Merge all watched env files in priority order and apply to process.env.
// Keys removed from every file are deleted from process.env.
async function applyMergedEnv() {
  const merged = {};
  for (const filePath of envWatchPaths) {
    const vars = await readEnvFile(filePath);
    envFileCache.set(filePath, vars);
    Object.assign(merged, vars);
  }

  // Collect all keys previously tracked across every watched file
  const allPrevKeys = new Set(
    [...envFileCache.values()].flatMap((v) => Object.keys(v))
  );
  // Delete keys that no longer appear in any file
  for (const key of allPrevKeys) {
    if (!(key in merged)) {
      delete process.env[key];
    }
  }
  // Apply merged values
  for (const [key, value] of Object.entries(merged)) {
    process.env[key] = value;
  }
}

// Single shared debounce timer and in-flight lock for all env file changes.
let envDebounceTimer = null;
let envRestartInFlight = false;

function scheduleEnvReload(changedLabel) {
  if (envDebounceTimer) clearTimeout(envDebounceTimer);
  envDebounceTimer = setTimeout(async () => {
    envDebounceTimer = null;
    if (envRestartInFlight) return;
    envRestartInFlight = true;
    try {
      console.log(`[watch] ${changedLabel} changed — reloading env and restarting server...`);
      await applyMergedEnv();
      await startServer();
    } finally {
      envRestartInFlight = false;
    }
  }, 150);
}

function watchEnvDir(filePath) {
  const label = path.relative(repoRoot, filePath);
  const dir = path.dirname(filePath);
  const filename = path.basename(filePath);

  fsWatch(dir, { persistent: false }, (_, changedFile) => {
    if (changedFile === filename) {
      scheduleEnvReload(label);
    }
  });

  if (existsSync(filePath)) {
    console.log(`[watch] Watching env file: ${label}`);
  } else {
    console.log(`[watch] Watching for env file to appear: ${label}`);
  }
}

async function setupEnvWatchers(filePaths) {
  for (const filePath of filePaths) {
    envWatchPaths.push(filePath);
    watchEnvDir(filePath);
  }
  await applyMergedEnv();
}

let serverProcess = null;

function freePort(port) {
  return new Promise((resolve) => {
    const proc = spawn("fuser", ["-k", `${port}/tcp`], { stdio: "ignore" });
    proc.on("close", () => resolve());
    proc.on("error", () => resolve());
  });
}

function waitForExit(proc, timeoutMs = 5000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    proc.on("exit", finish);
    setTimeout(() => {
      if (!done) {
        proc.kill("SIGKILL");
      }
    }, timeoutMs);
  });
}

const port = process.env.PORT ?? "8080";

async function startServer() {
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    await waitForExit(serverProcess);
    serverProcess = null;
  }

  await freePort(port);

  serverProcess = spawn(
    "node",
    ["--enable-source-maps", path.join(distDir, "index.mjs")],
    { stdio: "inherit", env: process.env }
  );

  serverProcess.on("exit", (code, signal) => {
    if (signal !== "SIGTERM" && signal !== "SIGKILL") {
      console.error(`[watch] Server exited unexpectedly (code=${code})`);
    }
  });
}

await freePort(port);
await rm(distDir, { recursive: true, force: true });

const ctx = await esbuildContext({
  entryPoints: [path.resolve(artifactDir, "src/index.ts")],
  platform: "node",
  bundle: true,
  format: "esm",
  outdir: distDir,
  outExtension: { ".js": ".mjs" },
  logLevel: "info",
  external: [
    "*.node",
    "y-websocket",
    "yjs",
    "lib0",
    "lib0/*",
    "y-protocols",
    "y-protocols/*",
    "sharp",
    "better-sqlite3",
    "sqlite3",
    "canvas",
    "bcrypt",
    "argon2",
    "fsevents",
    "re2",
    "farmhash",
    "xxhash-addon",
    "bufferutil",
    "utf-8-validate",
    "ssh2",
    "cpu-features",
    "dtrace-provider",
    "isolated-vm",
    "lightningcss",
    "pg-native",
    "oracledb",
    "mongodb-client-encryption",
    "nodemailer",
    "handlebars",
    "knex",
    "typeorm",
    "protobufjs",
    "onnxruntime-node",
    "@tensorflow/*",
    "@prisma/client",
    "@mikro-orm/*",
    "@grpc/*",
    "@swc/*",
    "@aws-sdk/*",
    "@azure/*",
    "@opentelemetry/*",
    "@google-cloud/*",
    "@google/*",
    "googleapis",
    "firebase-admin",
    "@parcel/watcher",
    "@sentry/profiling-node",
    "@tree-sitter/*",
    "aws-sdk",
    "classic-level",
    "dd-trace",
    "ffi-napi",
    "grpc",
    "hiredis",
    "kerberos",
    "leveldown",
    "miniflare",
    "mysql2",
    "newrelic",
    "odbc",
    "piscina",
    "realm",
    "ref-napi",
    "rocksdb",
    "sass-embedded",
    "sequelize",
    "serialport",
    "snappy",
    "tinypool",
    "usb",
    "workerd",
    "wrangler",
    "zeromq",
    "zeromq-prebuilt",
    "playwright",
    "puppeteer",
    "puppeteer-core",
    "electron",
  ],
  sourcemap: "linked",
  plugins: [
    esbuildPluginPino({ transports: ["pino-pretty"] }),
    {
      name: "restart-server",
      setup(build) {
        build.onEnd((result) => {
          if (result.errors.length > 0) {
            console.error("[watch] Build failed, not restarting server.");
            return;
          }
          console.log("[watch] Build succeeded, restarting server...");
          startServer().catch((err) =>
            console.error("[watch] Restart error:", err)
          );
        });
      },
    },
  ],
  banner: {
    js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';

globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
    `,
  },
});

await ctx.watch();
console.log("[watch] Watching for changes in src/...");

await setupEnvWatchers([
  path.resolve(repoRoot, ".env"),
  path.resolve(artifactDir, ".env"),
]);

process.on("SIGINT", async () => {
  console.log("[watch] Shutting down...");
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    await waitForExit(serverProcess);
  }
  await ctx.dispose();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    await waitForExit(serverProcess);
  }
  await ctx.dispose();
  process.exit(0);
});
