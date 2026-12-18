/**
 * Type-checks every tsconfig project in parallel.
 *
 * The three projects cover disjoint file sets and each writes its own
 * `.tsbuildinfo`, so they can run at the same time instead of sequentially.
 *
 * Usage: node scripts/check-types.cjs
 */

const { spawn } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const tscBin = path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc');
const projects = ['tsconfig.node.json', 'tsconfig.web.json', 'tsconfig.misc.json'];

function runProject(project) {
  const label = project.replace(/^tsconfig\./, '').replace(/\.json$/, '');

  return new Promise(resolve => {
    const child = spawn(
      process.execPath,
      [tscBin, '--noEmit', '-p', path.join(repoRoot, 'config', project)],
      { cwd: repoRoot }
    );

    const forward = stream => {
      let pending = '';
      stream.setEncoding('utf8');
      stream.on('data', chunk => {
        pending += chunk;
        const lines = pending.split(/\r?\n/);
        pending = lines.pop() ?? '';
        for (const line of lines) {
          process.stdout.write(`[${label}] ${line}\n`);
        }
      });
      stream.on('end', () => {
        if (pending) {
          process.stdout.write(`[${label}] ${pending}\n`);
        }
      });
    };

    forward(child.stdout);
    forward(child.stderr);
    child.on('error', error => {
      process.stdout.write(`[${label}] ${error.message}\n`);
      resolve(1);
    });
    child.on('close', code => resolve(code ?? 1));
  });
}

async function main() {
  const codes = await Promise.all(projects.map(runProject));

  const failed = codes.filter(code => code !== 0).length;
  if (failed > 0) {
    console.error(`check-types: ${failed} project(s) failed`);
    process.exit(1);
  }
}

main().catch(error => {
  console.error('check-types:', error);
  process.exit(1);
});
