/**
 * Runs the E2E suite across Playwright shards that execute concurrently.
 *
 * Why this exists:
 *  - `--shard` splits tests across separate Playwright processes, but every
 *    process would try to boot its own `webServer` on port 4173. This script
 *    starts one Vite dev server, waits for it, and passes PW_SKIP_WEBSERVER to
 *    the shards so they reuse it.
 *  - `profiling.e2e.ts` must not be sharded: its collector is process-local and
 *    `test.afterAll` folds it into one report, so it runs as a single extra job.
 *
 * Usage:
 *   node scripts/run-e2e-shards.cjs
 *   SHARDS=8 PW_WORKERS=2 node scripts/run-e2e-shards.cjs
 *   SHARDS=4 NO_PROFILING=1 node scripts/run-e2e-shards.cjs
 *
 * Env:
 *   SHARDS        shard count (default 4)
 *   PW_WORKERS    workers per shard (default: logical cores / SHARDS)
 *   NO_PROFILING  set to 1 to skip the profiling job
 */

const { spawn, spawnSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.join(__dirname, '..');
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PLAYWRIGHT_CLI = path.join(
  path.dirname(require.resolve('playwright/package.json')),
  'cli.js'
);
const VITE_CLI = path.join(path.dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');
const E2E_CONFIG = path.join(repoRoot, 'config', 'playwright.e2e.config.ts');
const VISUAL_CONFIG = path.join(repoRoot, 'config', 'vite.visual.config.ts');
const isWindows = process.platform === 'win32';

const threads = os.cpus().length || 4;
const requestedShards = Math.max(1, Number(process.env.SHARDS) || 4);
// Leave a core for the preview server and OS on low-core hosts instead of
// spawning four shards x four workers on a machine with four logical cores.
const usableThreads = Math.max(1, threads - 1);
const shards = Math.max(1, Math.min(requestedShards, usableThreads));
const workersPerShard = Math.max(
  1,
  Number(process.env.PW_WORKERS) || Math.floor(usableThreads / shards)
);

function prefixedRun(label, args, extraEnv = {}) {
  return new Promise(resolve => {
    const prefix = `[${label}] `;
    const child = spawn(process.execPath, [PLAYWRIGHT_CLI, 'test', '-c', E2E_CONFIG, ...args], {
      cwd: repoRoot,
      env: { ...process.env, PW_SKIP_WEBSERVER: '1', ...extraEnv },
    });

    const forward = stream => {
      let pending = '';
      stream.setEncoding('utf8');
      stream.on('data', chunk => {
        pending += chunk;
        const lines = pending.split(/\r?\n/);
        pending = lines.pop() ?? '';
        for (const line of lines) {
          process.stdout.write(`${prefix}${line}\n`);
        }
      });
      stream.on('end', () => {
        if (pending) {
          process.stdout.write(`${prefix}${pending}\n`);
        }
      });
    };

    forward(child.stdout);
    forward(child.stderr);
    child.on('error', error => {
      process.stdout.write(`${prefix}${error.message}\n`);
      resolve(1);
    });
    child.on('close', code => resolve(code ?? 1));
  });
}

async function serverIsUp() {
  try {
    const response = await fetch(BASE_URL, { method: 'HEAD' });
    return response.status < 500;
  } catch {
    return false;
  }
}

async function waitForServer(timeoutMs, hasExited = () => false) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (hasExited()) {
      return false;
    }
    if (await serverIsUp()) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  return false;
}

function stopServer(child) {
  if (!child) {
    return;
  }
  if (isWindows) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  child.kill('SIGTERM');
}

async function main() {
  let server = null;

  if (await serverIsUp()) {
    console.log(`[shards] reusing preview server on ${BASE_URL}`);
  } else {
    console.log('[shards] building production renderer bundle...');
    const build = spawnSync(process.execPath, [VITE_CLI, 'build', '--config', VISUAL_CONFIG], {
      cwd: repoRoot,
      stdio: 'inherit',
    });
    if (build.status !== 0) {
      console.error('[shards] renderer build failed');
      process.exit(build.status ?? 1);
    }

    console.log(`[shards] starting preview server on ${BASE_URL}`);
    server = spawn(process.execPath, [VITE_CLI, 'preview', '--config', VISUAL_CONFIG], {
      cwd: repoRoot,
      stdio: 'ignore',
    });
    let serverExited = false;
    server.once('exit', () => {
      serverExited = true;
    });
    const up = await waitForServer(120_000, () => serverExited);
    if (!up) {
      console.error(
        '[shards] preview server did not start; run `yarn vite preview --config config/vite.visual.config.ts` manually'
      );
      stopServer(server);
      process.exit(1);
    }
  }

  const runProfiling = process.env.NO_PROFILING !== '1';
  console.log(
    `[shards] ${shards} shard(s) x ${workersPerShard} worker(s)` +
      (runProfiling ? ' + profiling (1 worker, serial)' : '')
  );

  const jobs = [];
  for (let index = 1; index <= shards; index += 1) {
    jobs.push(
      prefixedRun(
        `shard ${index}/${shards}`,
        [
          '--project=chromium',
          `--shard=${index}/${shards}`,
          // Every process cleans and recreates its output dir on startup, so a
          // shared `test-results/` makes concurrent shards delete each other's
          // `.playwright-artifacts-*` folders (ENOENT on worker start).
          `--output=test-results/shard-${index}`,
          '--reporter=dot',
        ],
        { PW_WORKERS: String(workersPerShard) }
      )
    );
  }

  const codes = await Promise.all(jobs);
  if (runProfiling) {
    // Profiling runs alone after all functional shards settle so CPU/GC work
    // from other Playwright processes cannot distort render budgets.
    codes.push(
      await prefixedRun(
        'profiling',
        [
          '--project=chromium-profiling',
          '--output=test-results/profiling',
          '--reporter=dot',
        ],
        { PW_WORKERS: '1' }
      )
    );
  }
  stopServer(server);

  const failed = codes.filter(code => code !== 0).length;
  if (failed > 0) {
    console.error(`[shards] ${failed} job(s) failed`);
    process.exit(1);
  }
  console.log('[shards] all jobs passed');
}

main().catch(error => {
  console.error('[shards]', error);
  process.exit(1);
});
