import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHost, observeFramePair } from '../../public/host.mjs';
import { parseProject } from '../../src/project/model';
import { programFiles } from '../../src/lessons/catalog';
import { observeLoopOutput } from '../../public/loop-worksheet.mjs';
import { observeEchoBus } from '../../public/i2c-worksheet.mjs';
import { checkFrames } from '../../src/radni-listovi/frameCheck';

let input = '';
for await (const chunk of process.stdin) {
  input += chunk;
  if (Buffer.byteLength(input) > 4194304) throw Error('Prevelik projekt.');
}
const {kind, document} = JSON.parse(input);
const project = parseProject(document);
const root = process.env.LAB_GRADER_PUBLIC!;
const { loadMicroPython } = await import(pathToFileURL(root + '/runtime/micropython.mjs').href);
const host = createHost(() => {}, {powered:project.settings.powered, swapped:project.settings.swapped});
const loop = kind === 'loop-a' || kind === 'loop-c' ? observeLoopOutput(host) : undefined;
const mp = await loadMicroPython({ heapsize: 4194304, pystack: 16384, stdout:loop?.output ?? (()=>{}), stderr() {}, linebuffer: false });
const echo = kind === 'i2c-echo' ? observeEchoBus(host) : undefined;
const frames = echo || loop ? [] : observeFramePair(host);
mp._module.labHost = host;
mp.FS.writeFile('/machine.py', await readFile(root + '/machine.py', 'utf8'));
for (const [file, value] of Object.entries(loop ? {} : programFiles(project)) as [string,string][]) {
  if (file.split('/').some(s => ['machine.py', '_lab.py', 'project.json'].includes(s.toLowerCase()))) continue;
  const dirs = file.split('/').slice(0, -1);
  let dir = '';
  for (const part of dirs) {
    dir += '/' + part;
    if (!mp.FS.analyzePath(dir).exists) mp.FS.mkdir(dir);
  }
  mp.FS.writeFile('/' + file, value);
}
mp.FS.writeFile('/main.py', kind === 'loop-c' ? project.files['oporavak.py'] ?? '' : project.files[project.entryFile]);
let status = 'evaluated';
try {
  await mp.runPython("exec(compile(open('/main.py').read(), 'main.py', 'exec'))");
} catch {
  status = 'program_error';
}
if (loop) {
  process.stdout.write(JSON.stringify(loop.finish(status === 'evaluated')));
} else {
  const criteria = echo ? echo(status === 'evaluated').criteria : checkFrames(status === 'evaluated' ? frames : []);
  const message = echo ? 'Provjeren je trag I2C prijenosa.' : 'Provjereni su pikseli predanog programa.';
  process.stdout.write(JSON.stringify({
    status, criteria,
    points: criteria.reduce((n, c) => n + c.points, 0), maxPoints: 10,
    message: status === 'evaluated' ? message : 'Program je prijavio pogrešku tijekom izvođenja.',
  }));
}
