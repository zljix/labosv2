import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
// Provide a single offline script to a worker under an opaque sandbox origin.
export function grade4Runtime() {
  const id = 'virtual:labos-grade4-runtime';
  return {
    name: 'labos-grade4-runtime',
    resolveId(value) {
      if (value === id) return '\0' + id;
    },
    async load(value) {
      if (value !== '\0' + id) return;
      const result = await build({
        entryPoints: ['src/grade4/runner-entry.js'],
        platform: 'browser',
        format: 'iife',
        bundle: true,
        write: false,
        minify: true,
        legalComments: 'inline',
        target: 'es2022',
        external: ['fs', 'path', 'crypto'],
        define: { 'process.env.NODE_ENV': '"production"' },
      });
      for (const path of ['src/grade4/runner-entry.js', 'src/grade4/web-engine.js']) this.addWatchFile(fileURLToPath(new URL('../' + path, import.meta.url)));
      return 'export default ' + JSON.stringify(result.outputFiles[0].text);
    },
  };
}
