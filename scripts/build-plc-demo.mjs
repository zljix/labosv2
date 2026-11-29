import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The portable classroom copy uses exactly the same editor and grading code as the full Labos application.
const compiled = await build({
  stdin: {
    contents:
      "import { createRoot } from 'react-dom/client'; import Panel from './plc/Workspace'; createRoot(document.querySelector('#root')).render(<Panel/>);",
    resolveDir: resolve('src'),
    loader: 'tsx',
  },
  bundle: true,
  write: false,
  outfile: 'panel.js',
  minify: true,
  target: 'es2022',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'original-r4-front',
      setup(plugin) {
        plugin.onResolve({ filter: /panel-r4\.svg\?url$/ }, () => ({
          path: resolve('src/plc/panel-r4.svg'),
          namespace: 'panel',
        }));
        plugin.onLoad({ filter: /.*/, namespace: 'panel' }, ({ path }) => ({
          contents:
            'export default ' +
            JSON.stringify('data:image/svg+xml;base64,' + readFileSync(path).toString('base64')),
          loader: 'js',
        }));
      },
    },
  ],
});
const source = (ext) => compiled.outputFiles.find((file) => file.path.endsWith(ext)).text;
const worksheets = ['LAD', 'FBD']
  .map((language) => {
    const bytes = readFileSync('public/pokusi/plc-r4/Zapisnik_PLC_R4_' + language + '.docx');
    return (
      '<link rel="alternate" data-plc-pilot="' +
      language +
      '" href="data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' +
      bytes.toString('base64') +
      '">'
    );
  })
  .join('');
mkdirSync('release', { recursive: true });
writeFileSync(
  'release/PLC_panel_R4.html',
  `<!doctype html>
<html lang="hr" data-plc-standalone="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PLC panel R4 · Labos v2</title>${worksheets}<style>html,body{margin:0}body{font-family:system-ui,sans-serif}${source('.css')}</style></head>
<body><div id="root"></div><script>${source('.js').replaceAll(/<\/script/gi, '<\\/script')}</script></body></html>`,
);
