/**
 * Checks for React component function parameters that are destructured
 * with an underscore-prefixed alias, indicating they're intentionally unused.
 * These should be removed from the destructuring entirely.
 *
 * Usage: node scripts/check-underscored-props.cjs
 */

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const srcDir = path.join(__dirname, '..', 'src');

// Pattern: in a function signature, look for destructured params with _-prefixed aliases
// e.g., `{ focusedZone: _focusedZone }`
const pattern = /(\w+)\s*:\s*(_\w+)/g;

let hasErrors = false;

function walkDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('__') && entry.name !== 'node_modules') {
      walkDir(fullPath);
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      checkFile(fullPath);
    }
  }
}

function checkFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match;
    // Reset lastIndex
    pattern.lastIndex = 0;

    while ((match = pattern.exec(line)) !== null) {
      const propName = match[1];
      const aliasName = match[2];

      // Only flag if the alias starts with _ and is different from the prop name
      if (aliasName.startsWith('_') && propName !== aliasName) {
        // Verify this is inside a function parameter destructuring
        // by checking surrounding context
        const lineBefore = lines[i - 1] || '';
        const lineAfter = lines[i + 1] || '';
        const context = lineBefore + line + lineAfter;

        // Must be within a destructuring pattern (surrounded by { })
        if (
          /{\s*$/.test(lineBefore) ||
          /{[^}]*$/.test(context) ||
          /,\s*$/.test(line) ||
          /,\s*$/.test(lineBefore)
        ) {
          console.error(
            `\x1b[31mError\x1b[0m: ${path.relative(process.cwd(), filePath)}:${i + 1}:${match.index + 1} ` +
              `Prop \`${propName}\` is aliased with underscore prefix (\`${aliasName}\`), ` +
              `meaning it's unused. Remove it from the destructuring.`
          );
          hasErrors = true;
        }
      }
    }
  }
}

// Walk the src directory
walkDir(srcDir);

if (hasErrors) {
  process.exit(1);
}
