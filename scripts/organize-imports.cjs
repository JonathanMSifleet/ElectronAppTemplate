const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..');
const sourceRoot = path.join(repoRoot, 'src');
const biomeCli = require.resolve('@biomejs/biome/bin/biome');
const biomeConfigPath = path.join('config', 'biome.json');
const supportedExtensions = new Set(['.ts', '.tsx']);
const excludedRelativePaths = new Set();

/**
 * One Biome process per file costs ~80ms of startup, which dominated the whole
 * `lint:fix` run on large change sets. Run a bounded pool instead: each Biome
 * invocation is single-threaded, so a few in flight is enough to saturate the
 * machine without spawning hundreds of processes.
 */
const IMPORT_SORT_CONCURRENCY = Math.max(2, Math.min(8, os.cpus().length));
/** Keep the command line well under Windows' ~32 KB limit. */
const IMPORT_SORT_BATCH_SIZE = 60;

function normalizeRelativePath(filePath) {
  return path.normalize(filePath);
}

function collectSourceFiles(currentDirectory) {
  const entries = fs.readdirSync(currentDirectory, { withFileTypes: true });

  return entries.flatMap(entry => {
    const fullPath = path.join(currentDirectory, entry.name);

    if (entry.isDirectory()) {
      return collectSourceFiles(fullPath);
    }

    if (!entry.isFile()) {
      return [];
    }

    const extension = path.extname(entry.name);
    if (!supportedExtensions.has(extension)) {
      return [];
    }

    const relativePath = normalizeRelativePath(path.relative(repoRoot, fullPath));
    if (excludedRelativePaths.has(relativePath)) {
      return [];
    }

    return [relativePath];
  });
}

function runGitCommand(args) {
  return spawnSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
}

function parseNullSeparatedPaths(output) {
  return output
    .split('\0')
    .map(filePath => filePath.trim())
    .filter(filePath => filePath.length > 0);
}

function collectModifiedSourceFiles() {
  const changedFiles = new Set();

  const diffResult = runGitCommand([
    'diff',
    '--name-only',
    '-z',
    '--diff-filter=ACMR',
    'HEAD',
    '--',
    'src',
  ]);

  if (diffResult.status === 0) {
    for (const filePath of parseNullSeparatedPaths(diffResult.stdout)) {
      changedFiles.add(normalizeRelativePath(filePath));
    }
  } else {
    return null;
  }

  const untrackedResult = runGitCommand([
    'ls-files',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    'src',
  ]);

  if (untrackedResult.status === 0) {
    for (const filePath of parseNullSeparatedPaths(untrackedResult.stdout)) {
      changedFiles.add(normalizeRelativePath(filePath));
    }
  }

  return Array.from(changedFiles).filter(filePath => {
    if (!supportedExtensions.has(path.extname(filePath))) {
      return false;
    }

    return !excludedRelativePaths.has(filePath);
  });
}

function runBiomeOrganize(filePaths) {
  return new Promise(resolve => {
    const child = spawn(
      process.execPath,
      [
        biomeCli,
        'check',
        '--config-path',
        biomeConfigPath,
        '--write',
        '--only=assist/source/organizeImports',
        ...filePaths,
      ],
      { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'] }
    );

    let output = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      output += chunk;
    });
    child.stderr.on('data', chunk => {
      output += chunk;
    });

    child.on('error', error =>
      resolve({ filePaths, status: 1, output: error.message, fatal: true })
    );
    child.on('close', status => resolve({ filePaths, status: status ?? 1, output, fatal: false }));
  });
}

const organizeFile = async filePath => {
  const result = await runBiomeOrganize([filePath]);
  return { ...result, filePath };
};

const organizeBatch = filePaths => runBiomeOrganize(filePaths);

async function runPool(items, worker) {
  let nextIndex = 0;
  const results = new Array(items.length);

  const runners = Array.from({ length: Math.min(IMPORT_SORT_CONCURRENCY, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index]);
    }
  });

  await Promise.all(runners);
  return results;
}

async function run() {
  if (!fs.existsSync(sourceRoot)) {
    console.error('Expected src directory was not found.');
    process.exit(1);
  }

  const modifiedSourceFiles =
    collectModifiedSourceFiles() ?? collectSourceFiles(sourceRoot);
  const sourceFiles = modifiedSourceFiles.sort((left, right) => left.localeCompare(right));

  if (sourceFiles.length === 0) {
    console.log('No modified source files matched for import sorting.');
    return;
  }

  const batches = [];
  for (let index = 0; index < sourceFiles.length; index += IMPORT_SORT_BATCH_SIZE) {
    batches.push(sourceFiles.slice(index, index + IMPORT_SORT_BATCH_SIZE));
  }
  console.log(
    `Organizing imports in ${sourceFiles.length} modified files (${batches.length} batched Biome runs)...`
  );

  const batchResults = await runPool(batches, organizeBatch);
  const results = [];
  for (const batchResult of batchResults) {
    if (batchResult.status === 0 || batchResult.fatal) {
      results.push(...batchResult.filePaths.map(filePath => ({ ...batchResult, filePath })));
      continue;
    }
    // Surface per-file diagnostics only when a batch actually failed.
    results.push(...(await runPool(batchResult.filePaths, organizeFile)));
  }

  const fatal = results.find(result => result.fatal);
  if (fatal) {
    console.error(`Failed to invoke Biome for ${fatal.filePath}.`);
    console.error(fatal.output);
    process.exit(1);
  }

  const skippedFiles = results.filter(result => result.status !== 0);

  if (skippedFiles.length > 0) {
    // Biome prints the diagnostics that blocked the sort, so surface them the
    // same way the previous inherit-stdio loop did.
    for (const result of skippedFiles) {
      if (result.output.trim() !== '') {
        process.stderr.write(
          result.output.endsWith('\n') ? result.output : `${result.output}\n`
        );
      }
    }
    console.warn(
      `Biome reported diagnostics that prevented import sorting in ${skippedFiles.length} files.`
    );
    for (const result of skippedFiles) {
      console.warn(` - ${result.filePath}`);
    }
  }

  console.log('Biome import sorting completed successfully.');
}

run().catch(error => {
  console.error('Import sorting failed:', error);
  process.exit(1);
});
