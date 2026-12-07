import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const frontend = fileURLToPath(new URL('../../', import.meta.url));
const coverage = process.argv.includes('--coverage');
const flags = coverage ? ['--experimental-test-coverage', '--test-coverage-include=**/src/app/**'] : [];
const result = spawnSync(process.execPath, [
  '--enable-source-maps', '--import', './tests/audit/load-typescript.mjs',
  '--test', ...flags, './tests/audit/services.test.ts',
], { stdio: 'inherit', cwd: frontend });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
