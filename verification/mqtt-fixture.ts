import { readFileSync as read } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadMicroPython } from '../public/runtime/micropython.mjs';
import type { Project } from '../src/project/model';
import {
  mqttProfile,
  type MqttId,
  type MqttRecipe,
  type MqttAction,
  type Effect,
} from '../src/network/mqttLab';
import { mqttDetails } from '../src/network/mqttCourse';
import { trialSnapshot, trialFile, responseFile } from '../src/grading/snapshot';
import { replayMqtt } from '../src/network/httpExperiment';
import { traceRecipe, writeCapture } from './http-course-fixture';
export function mqttStarter(key: string, target: string): Project {
  return JSON.parse(
    read('.build/school-catalog/' + key.replace('/', '-').replace('.', '_') + '-' + target + '.json', 'utf8'),
  );
}
export function mqttProgram(p: Project) {
  const q = structuredClone(p),
    mp = p.language === 'micropython';
  for (const file of [p.entryFile, mp ? 'mreza.py' : 'mreza.h'])
    q.files[file] = read('public/pokusi/mqtt/' + file, 'utf8');
  if (!mp) q.files['s3-build.json'] = read('public/pokusi/mqtt/pocetni.json', 'utf8');
  return q;
}
export function referenceMqtt(p: Project, id: MqttId): MqttRecipe {
  const actions: MqttAction[] = [];
  const next = (n = 1) => {
    for (let i = 0; i < n; i++) actions.push({ kind: 'next' });
  };
  const send = (effect: Effect, n = 1) => {
    actions.push({ kind: 'send', effect });
    next(n);
  };
  const sample = () => actions.push({ kind: 'sample' });
  const input = (temperature: number) => {
    actions.push({ kind: 'input', temperature });
    next();
  };
  const pause = () => {
    actions.push({ kind: 'supervise', on: false });
    next(5);
    actions.push({ kind: 'supervise', on: true });
    next(3);
  };
  next(2);
  sample();
  if (id === 'V2.5') {
    for (const t of [28, 29.9, 30, 29, 28, 30]) input(t);
    actions.push({ kind: 'input', fault: 'disconnected' });
    next(2);
    actions.push({ kind: 'input', fault: 'none', temperature: 29 });
    next(3);
  } else {
    if (id === 'V2.6') {
      next();
      sample();
    }
    send('OPEN');
    if (id === 'V2.3') {
      actions.push({ kind: 'select', line: 9 });
      send('AUTO');
      actions.push({ kind: 'watch', device: '' });
      next();
      actions.push({ kind: 'watch', device: 'u07' });
    } else if (id === 'V2.S') {
      send('DUPLICATE');
      send('AUTO');
      send('EXPIRED', 5);
      send('OPEN');
      pause();
    } else {
      send('CLOSE');
      send('AUTO');
      if (id === 'V2.4') {
        send('OPEN');
        send('DUPLICATE');
        send('UNKNOWN');
        send('AUTO');
      }
      if (id === 'V2.6') {
        input(30);
        input(28);
        input(29);
      }
      send('CLOSE');
      pause();
      if (id === 'V2.6') send('CLOSE');
    }
  }
  return { version: 1, exercise: id, profile: mqttProfile(p), boot: '31abcdef07f01289', actions };
}
export function prepareMqttWork(p: Project, id: MqttId) {
  const program = id === 'V2.3' ? mqttProgram(p) : p;
  if (id === 'V2.3') writeCapture(p, 0, p, traceRecipe(p));
  p.files[trialFile(id === 'V2.3' ? 1 : 0)] = JSON.stringify({
    ...JSON.parse(trialSnapshot(program)),
    mqtt: referenceMqtt(p, id),
  });
  p.files[responseFile] = mqttDetails[id].answer;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { project, recipe } = JSON.parse(read(0, 'utf8'));
  const lab = await replayMqtt(
    project,
    project.language === 'micropython'
      ? undefined
      : JSON.parse(read('public/pokusi/mqtt/pocetni.json', 'utf8')),
    { load: loadMicroPython, machine: read('public/machine.py', 'utf8') },
    recipe,
  );
  process.stdout.write(JSON.stringify(lab.view));
  process.exit(0);
}
