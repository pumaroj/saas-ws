/**
 * Start Next.js on the first free port at/above the preferred one.
 * Usage: node ../../scripts/next-dev.mjs 3000
 */
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const preferred = Number(process.argv[2] || process.env.PORT || 3000);
const isWin = process.platform === "win32";

function canListen(port) {
  // Bind :: so we match Next's dual-stack listen (Windows: 0.0.0.0 ≠ ::: free check)
  return new Promise((resolvePromise) => {
    const server = createServer();
    server.unref();
    server.on("error", () => resolvePromise(false));
    server.listen({ port, host: "::", ipv6Only: false }, () => {
      server.close(() => resolvePromise(true));
    });
  });
}

async function findFreePort(start) {
  let port = start;
  for (let i = 0; i < 40; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if (await canListen(port)) return port;
    port += 1;
  }
  throw new Error(`No free port found from ${start}`);
}

function resolveNextBin(cwd) {
  const candidates = [
    resolve(cwd, "node_modules/next/dist/bin/next"),
    resolve(cwd, "../../node_modules/next/dist/bin/next"),
  ];
  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  return null;
}

const port = await findFreePort(preferred);
const cwd = process.cwd();
const label = cwd.includes("marketing")
  ? "marketing"
  : cwd.includes("web")
    ? "web"
    : "next";

console.log(`[${label}] preferred ${preferred} → using http://localhost:${port}`);

const nextBin = resolveNextBin(cwd);
// localhost often accumulates cookies from many apps → HTTP 431 without a larger header limit
const existingNodeOpts = process.env.NODE_OPTIONS ?? "";
const headerFlag = "--max-http-header-size=131072";
const nodeOptions = existingNodeOpts.includes("--max-http-header-size")
  ? existingNodeOpts
  : `${existingNodeOpts} ${headerFlag}`.trim();
const env = {
  ...process.env,
  PORT: String(port),
  NODE_OPTIONS: nodeOptions,
};

/** @type {import('node:child_process').ChildProcess} */
let child;

if (nextBin) {
  // Direct node spawn — reliable on Windows (avoids pnpm.cmd EINVAL)
  child = spawn(process.execPath, [nextBin, "dev", "--port", String(port)], {
    cwd,
    stdio: "inherit",
    env,
    shell: false,
  });
} else {
  // Fallback
  child = spawn("pnpm", ["exec", "next", "dev", "--port", String(port)], {
    cwd,
    stdio: "inherit",
    env,
    shell: isWin,
  });
}

child.on("error", (err) => {
  console.error(`[${label}] failed to start Next:`, err);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.exit(1);
  }
  process.exit(code ?? 1);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (!child.killed) child.kill(sig);
  });
}
