import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, '..');

await esbuild.build({
  entryPoints: [resolve(pkgRoot, 'server/index.ts')],
  outfile: resolve(pkgRoot, 'dist/server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});

console.log('[mcp-studio] built dist/server.mjs');

await esbuild.build({
  stdin: {
    contents: [
      "import { readRuntimeStatus } from './server/config-store.ts';",
      "export {",
      "  ActionSchema,",
      "  ConfigPatchSchema,",
      "  getAdAstraHome,",
      "  getAdAstraHome as getAdAstraHomeDir,",
      "  getSnapshot,",
      "  getSnapshot as buildStudioSnapshot,",
      "  readConfig,",
      "  readRuntimeStatus,",
      "  syncAgyGuiseEngineMode,",
      "  triggerAction,",
      "  updateConfig,",
      "} from './server/config-store.ts';",
      "export { installDataDisplayPack } from './server/companions.ts';",
      "export {",
      "  findInstalledInstallDir,",
      "  findInstalledLayout,",
      "  isReadOnlyAsarPath,",
      "  resolveInstallLayout,",
      "} from './server/runtime-paths.ts';",
      "export { STUDIO_VERSION } from './server/update-checker.ts';",
      "export {",
      "  DEFAULT_ASTRA_CONFIG,",
      "  DEFAULT_TELEMETRY_CONFIG,",
      "  DEFAULT_TYPOGRAPHY_CONFIG,",
      "  PRESETS,",
      "} from '@ad-astra/design-tokens';",
      "export function inspectCompanionPlugins() {",
      "  return readRuntimeStatus().companions ?? [];",
      "}",
    ].join('\n'),
    resolveDir: pkgRoot,
    loader: 'ts',
    sourcefile: 'studio-core-entry.ts',
  },
  outfile: resolve(pkgRoot, 'dist/studio-core.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});

console.log('[mcp-studio] built dist/studio-core.mjs');
