import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Project } from '../src/project/model';
import { httpProfile, address, newRecipe } from '../src/network/httpLab';
import { replayHttp } from '../src/network/httpExperiment';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
export const httpBoot = '0182fabc76123490';
export function httpRecipe(p: Project) {
  const r = newRecipe(httpProfile(p), httpBoot);
  r.actions.push({ kind: 'open', value: address });
  for (let seq = 1; seq <= 3; seq++) r.actions.push({ kind: 'next' }, { kind: 'mark', boot: httpBoot, seq });
  for (const command of ['OPEN', 'CLOSE', 'AUTO'] as const)
    r.actions.push({ kind: 'command', command, authorized: true }, { kind: 'next' }, { kind: 'next' });
  return r;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { project, recipe } = JSON.parse(readFileSync(0, 'utf8'));
  const artifact = project.files['s3-build.json'] ? JSON.parse(project.files['s3-build.json']) : undefined;
  const mp = { load: loadMicroPython, machine: readFileSync('public/machine.py', 'utf8') };
  const lab = await replayHttp(project, artifact, mp, recipe);
  process.stdout.write(JSON.stringify({ view: lab.view, conditions: lab.conditions() }));
  process.exit(0);
}
