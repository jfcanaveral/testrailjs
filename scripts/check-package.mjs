// Installs the packed package in a temporary folder and loads it the ways users do.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const app = mkdtempSync(join(tmpdir(), 'testrailjs-'));
const run = (command, args, cwd = app) => execFileSync(command, args, { cwd, encoding: 'utf8' });

try {
  const [packed] = Object.values(JSON.parse(run('npm', ['pack', '--json', '--pack-destination', app], root)));
  const files = packed.files.map((file) => file.path);
  for (const file of ['dist/index.js', 'dist/index.d.ts', 'LICENSE', 'README.md']) {
    if (!files.includes(file)) throw new Error(`${file} is missing from the package`);
  }

  const use = "new TestRail({ url: 'https://example.testrail.io', user: 'u', apiKey: 'k' }).runs.getRun";
  writeFileSync(join(app, 'package.json'), '{ "private": true }');
  writeFileSync(join(app, 'esm.mjs'), `import { TestRail } from 'testrailjs';\n${use}.call;\n`);
  writeFileSync(join(app, 'cjs.cjs'), `const { TestRail } = require('testrailjs');\n${use}.call;\n`);
  writeFileSync(
    join(app, 'types.mts'),
    `import { TestRail, type Run } from 'testrailjs';\nexport const run: Promise<Run> = ${use}(1);\n` +
      `// @ts-expect-error IDs are numbers\n${use}('1');\n`,
  );
  run('npm', ['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts', `./${packed.filename}`]);
  run(process.execPath, ['esm.mjs']);
  // Jest cannot load an ES module with require. Node with this flag cannot either, so this catches it.
  run(process.execPath, ['--no-experimental-require-module', 'cjs.cjs']);
  run(process.execPath, [
    join(root, 'node_modules/typescript/bin/tsc'),
    '--noEmit', '--strict', '--module', 'nodenext', '--target', 'es2023', 'types.mts',
  ]);
  console.log(`Package works: ${packed.filename}, ${files.length} files`);
} catch (error) {
  console.error(error.stdout || error);
  process.exitCode = 1;
} finally {
  rmSync(app, { recursive: true, force: true });
}
