import { readFileSync as read } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
import { replayStation } from '../src/network/httpExperiment';
import {
  stationExercise,
  stationProfile,
  type StationAction,
  type StationRecipe,
  type StationId,
} from '../src/network/stationLab';
import { stationDetails } from '../src/network/stationCourse';
import { trialSnapshot, trialFile, responseFile } from '../src/grading/snapshot';
import type { Project } from '../src/project/model';

export function stationStarter(track: string, id: string, target: string): Project {
  return JSON.parse(
    read('.build/school-catalog/' + track + '-' + id.replace('.', '_') + '-' + target + '.json', 'utf8'),
  );
}
export function stationProgram(p: Project, threshold = 27) {
  const mp = p.language === 'micropython',
    file = mp ? 'ucenik.py' : 'ucenik.h',
    q = structuredClone(p);
  q.files[file] = read('public/pokusi/station/V4_6.' + (mp ? 'py' : 'h'), 'utf8');
  if (threshold === 28) q.files[file] = q.files[file].replace('= 27.0', '= 28.0');
  if (!mp)
    q.files['s3-build.json'] = read(
      'public/pokusi/station/pocetni-' + (threshold === 27 ? '6' : '28') + '.json',
      'utf8',
    );
  return q;
}
export function stationRecipe(p: Project, index = 0): StationRecipe {
  const id = stationExercise(p)!,
    actions: StationAction[] = [];
  const next = (n = 1) => {
    for (let i = 0; i < n; i++) actions.push({ kind: 'next' });
  };
  const mark = () => actions.push({ kind: 'sample' });
  const cmd = (effect: 'OPEN' | 'CLOSE' | 'AUTO' | 'FLY', n = 2) => {
    actions.push({ kind: 'send', effect });
    next(n);
  };
  const source = (sim: boolean) => actions.push({ kind: 'source', sim });
  const input = (temperature: number) => {
    actions.push({ kind: 'input', temperature });
    next(2);
  };
  next(3);
  mark();
  if (id === 'V4.4') {
    cmd('OPEN');
    cmd('CLOSE');
    cmd('AUTO');
    cmd('FLY');
    actions.push({ kind: 'delay', ms: 3000 });
    next(10);
    actions.push({ kind: 'delay', ms: 0 });
    next(2);
    cmd('CLOSE');
    actions.push({ kind: 'supervise', on: false });
    next(6);
    actions.push({ kind: 'supervise', on: true });
    next(3);
  } else if (id === 'V4.5') {
    source(true);
    next(9);
    cmd('CLOSE');
    cmd('AUTO');
    next(9);
    source(false);
    next(2);
    mark();
    next();
    mark();
    cmd('OPEN');
    cmd('AUTO');
  } else if (index === 0) {
    cmd('OPEN');
    cmd('AUTO');
    source(true);
    next(16);
    source(false);
    input(26);
    input(27);
  } else if (index === 1) {
    input(26);
    input(27);
    input(26);
    input(28);
  } else {
    input(26);
    input(27);
    mark();
    cmd('AUTO');
  }
  return { version: 1, exercise: id, profile: stationProfile(p), boot: '41abcdef07f0128' + index, actions };
}
export function prepareStationWork(p: Project, id: StationId) {
  for (let i = 0; i < (id === 'V4.6' ? 3 : 1); i++) {
    const q = stationProgram(p, i === 1 ? 28 : 27);
    p.files[trialFile(i)] = JSON.stringify({ ...JSON.parse(trialSnapshot(q)), station: stationRecipe(p, i) });
  }
  p.files[responseFile] = stationDetails[id].answer;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { project, recipe } = JSON.parse(read(0, 'utf8'));
  const lab = await replayStation(
    project,
    project.language === 'micropython' ? undefined : JSON.parse(project.files['s3-build.json']),
    { load: loadMicroPython, machine: read('public/machine.py', 'utf8') },
    recipe,
  );
  process.stdout.write(JSON.stringify(lab.view));
  process.exit(0);
}
