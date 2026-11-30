import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export async function buildGrade4Worker(
  entry = 'school/grader/grade4-child.ts',
  outfile = '.build/school-grader/grade4-child.mjs',
) {
  const guest = await build({
    entryPoints: ['school/grader/grade4-web-guest.js'],
    bundle: true,
    write: false,
    metafile: true,
    platform: 'browser',
    format: 'iife',
    globalName: 'Grade4Guest',
    target: 'es2022',
    minify: true,
    legalComments: 'inline',
    external: ['fs', 'path', 'crypto'],
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    plugins: [
      {
        name: 'school-grade4-guest',
        setup(b) {
          b.onResolve({ filter: /^virtual:school-grade4-guest$/ }, () => ({
            path: 'station',
            namespace: 'school-guest',
          }));
          b.onLoad({ filter: /.*/, namespace: 'school-guest' }, () => ({
            contents: guest.outputFiles[0].text,
            loader: 'text',
          }));
        },
      },
    ],
  });
  const notices = new Map();
  for (const input of Object.keys(guest.metafile.inputs).filter((p) => p.includes('node_modules/'))) {
    let dir = dirname(resolve(input));
    while (dir.includes('/node_modules/')) {
      const file = join(dir, 'package.json');
      if (existsSync(file)) {
        const pkg = JSON.parse(readFileSync(file, 'utf8'));
        if (pkg.name && pkg.version) {
          const key = pkg.name + '@' + pkg.version;
          if (!notices.has(key)) {
            const files = readdirSync(dir).filter((name) =>
              /^(?:licen[cs]e|copying|notice)(?:$|[.-])/i.test(name),
            );
            notices.set(
              key,
              [
                key + ' · ' + (pkg.license || ''),
                ...files.map((name) => readFileSync(join(dir, name), 'utf8')),
              ].join('\n'),
            );
          }
          break;
        }
      }
      dir = dirname(dir);
    }
  }
  writeFileSync(join(dirname(outfile), 'grade4-licenses.txt'), [...notices.values()].sort().join('\n\n'));
}
