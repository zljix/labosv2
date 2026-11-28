import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import type { Project } from '../src/project/model';
import { address, httpProfile, newRecipe, type Recipe, type HttpView } from '../src/network/httpLab';
import { responseFile, trialFile, trialSnapshot } from '../src/grading/snapshot';

export const startBoot = '0182fabc76123490';
export function boardView(p: Project, recipe: Recipe): HttpView {
  const proc = spawnSync(process.execPath, ['--import', 'tsx', 'verification/http-fixture.ts'], {
    input: JSON.stringify({ project: p, recipe }),
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
    timeout: 60000,
  });
  if (proc.status !== 0) throw Error(proc.stderr || String(proc.error));
  return JSON.parse(proc.stdout).view;
}
export function courseStarter(id: string, target: string): Project {
  const p:Project=JSON.parse(
    readFileSync('.build/school-catalog/iot-' + id.replace('.', '_') + '-' + target + '.json', 'utf8'),
  );
  // Exercise the frozen beta.7 HTTP comparison, including its original local MQTT source.
  if(id==='V2.3'||id==='V2.4'){
    const meta=JSON.parse(p.files['zbirka.json']);delete meta.mqttProfile;
    meta.gradingVersion=id==='V2.3'?2:1;meta.instructions=id==='V2.3'?'v15':'v14';
    p.files['zbirka.json']=JSON.stringify(meta);
    if(id==='V2.4'){
      const mp=target==='micropython';delete p.files[mp?'mreza.py':'mreza.h'];
      p.files[p.entryFile]=readFileSync('public/pokusi/network/main.'+(mp?'py':'ino'),'utf8').replace('"HTTP"','"MQTT"');
      if(!mp)p.files['s3-build.json']=readFileSync('public/pokusi/network/pocetni-mqtt.json','utf8');
    }
  }
  return p;
}
export function writeCapture(p: Project, index: number, program: Project, recipe?: Recipe) {
  const snapshot = JSON.parse(trialSnapshot(program));
  if (recipe) snapshot.network = recipe;
  p.files[trialFile(index)] = JSON.stringify(snapshot);
}
export function intervalProgram(p: Project, ms: number) {
  const q = structuredClone(p);
  q.files[q.entryFile] = q.files[q.entryFile].replace('INTERVAL_MS = 2000', 'INTERVAL_MS = ' + ms);
  if (q.language === 'arduino-cpp')
    q.files['s3-build.json'] = readFileSync(
      'public/pokusi/http/' + (ms === 3000 ? 'interval-3000' : 'pocetni') + '.json',
      'utf8',
    );
  return q;
}
export function timingRecipe(p: Project, index: number) {
  const boot = startBoot.slice(0, -1) + index;
  const r = newRecipe(httpProfile(p), boot, 'V2.2');
  r.actions.push(
    { kind: 'open', value: address },
    { kind: 'next' },
    { kind: 'mark', boot, seq: 1 },
    { kind: 'refresh' },
    { kind: 'refresh' },
    { kind: 'next' },
  );
  if (index === 1) r.actions.push({ kind: 'next' });
  r.actions.push({ kind: 'mark', boot, seq: 2 }, { kind: 'next' }, { kind: 'mark', boot, seq: 3 });
  if (index === 2)
    for (const temperature of [26.5, 27, 26.5, 26])
      r.actions.push({ kind: 'input', temperature }, { kind: 'next' }, { kind: 'next' });
  const v = boardView(p, r);
  if (v.marks.length !== 3) throw Error('Nepotpuna referentna serija: ' + JSON.stringify(v.marks));
  const [a, b, c] = v.marks;
  r.actions.push({ kind: 'intervals', first: b.time - a.time, second: c.time - b.time });
  return r;
}
export function traceRecipe(p: Project) {
  const r = newRecipe(httpProfile(p), startBoot, 'V2.3');
  r.actions.push({ kind: 'open', value: address }, { kind: 'next' }, { kind: 'mark', boot: r.boot, seq: 1 });
  for (const command of ['OPEN', 'AUTO'] as const)
    r.actions.push({ kind: 'command', command, authorized: true }, { kind: 'next' }, { kind: 'next' });
  r.actions.push(
    { kind: 'view', value: 'u99' },
    { kind: 'next' },
    { kind: 'view', value: '' },
    { kind: 'view', value: 'u' },
    { kind: 'view', value: 'u0' },
    { kind: 'view', value: 'u07' },
  );
  const row = boardView(p, r).traffic.find(
    (t) =>
      t.sender === 'ESP32' &&
      (p.language === 'micropython' ? t.response.command === 'OPEN' : t.request.ack?.cmd_id === 1),
  );
  if (!row) throw Error('Nema zahtjeva vezanog uz OPEN.');
  r.actions.push({ kind: 'inspect', line: row.n });
  return r;
}
export function prepareCourseWork(p: Project, id: string) {
  if (id === 'V2.2') {
    [2000, 3000, 2000].forEach((ms, index) => {
      const program = intervalProgram(p, ms);
      writeCapture(p, index, program, timingRecipe(program, index));
    });
    p.files[responseFile] = '1';
  } else {
    writeCapture(p, 0, p, traceRecipe(p));
    const target = p.language === 'micropython' ? 'micropython' : 's3-cpp';
    const mqtt = courseStarter('V2.4', target);
    writeCapture(p, 1, mqtt);
    p.files[responseFile] = '2';
  }
}
