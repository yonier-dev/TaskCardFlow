import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const root = new URL('../../', import.meta.url).href;
const sourceRoot = root + 'src/app/';
const testRoot = root + 'tests/audit/';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(root) && specifier.startsWith('.')) {
      const target = new URL(specifier + '.ts', context.parentURL);
      if (target.href.startsWith(sourceRoot) && existsSync(target)) return nextResolve(target.href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if ((url.startsWith(sourceRoot) || url.startsWith(testRoot)) && url.endsWith('.ts')) {
      const source = fileURLToPath(url);
      return {
        shortCircuit: true,
        format: 'module',
        source: transformSync(readFileSync(source, 'utf8'), {
          loader: 'ts',
          sourcefile: source,
          sourcemap: 'inline',
          format: 'esm',
          tsconfigRaw: { compilerOptions: { experimentalDecorators: true } },
        }).code,
      };
    }
    return nextLoad(url, context);
  },
});
