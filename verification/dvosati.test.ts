import {exchange, exchangeSummary} from '../src/dvosati/restEvidence';
import { light, starter } from './dvosati-fixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { lessons, isStation } from '../src/dvosati/guide';
import {
  restTrace,
  stationAssess,
  emptyStation,
  lightRun,
  readStation,
  type Op,
  type Send,
} from '../src/dvosati/station';
import { assignableUnits } from '../src/grade4/catalog';
import { fresh, importDraft, jsonDraft } from '../src/grade4/drafts';
import { report } from '../src/grade4/report';
import registry from '../school/grader/profiles.json';
import {
  readSheet,
  nativeProfile,
  nativeId,
  forTrack,
  parent,
  samples,
  pollTrace,
} from '../src/dvosati/native';
import { collectionProfile, projectCollectionVersion } from '../src/grading/collections';
const send = (time: number, rh = 55, node: 'P1' | 'P2' = 'P1'): Send => ({
  kind: 'send',
  node,
  time,
  rh,
  temp: 22,
});
const get = (id: string): Op => ({ kind: 'get', id });
test('Six new stations replay their measurements, reject empty or malformed work, and export the same result', () => {
  const runs = [light(2, 100), light(8, 100), light(5, 100)];
  const best = runs
    .map(lightRun)
    .filter((r) => r.delay !== null && r.delay <= 400)
    .sort((a, b) => a.switches - b.switches || a.delay! - b.delay!)[0].o.width;
  const cases: Record<string, [Op[], string]> = {
    'Z5.1': [[send(100), send(200, 45), send(300, 101)], '2'],
    'Z5.2': [[send(100), send(200, 45), get('P1-2'), get('absent'), get('P1-1')], 'P1-1'],
    'Z5.4': [[send(100), send(300, 45, 'P2'), send(200), get('P2-2')], 'P1-1 P1-3 P2-2'],
    'U9.1': [[light(0, 100), light(0, 200)], '0'],
    'U9.2': [[light(0, 200), light(5, 200)], '195 205'],
    'U9.3': [runs, String(best)],
  };
  for (const [id, [ops, answer]] of Object.entries(cases)) {
    assert(isStation(id));
    const w = readStation({ ops, answer }, id);
    assert(
      stationAssess(id, w).every((r) => r.pass),
      id,
    );
    assert(
      stationAssess(id, emptyStation()).every((r) => !r.pass),
      id,
    );
    assert(!stationAssess(id, { ops, answer: 'neispravno' })[3].pass);
    assert.throws(() => readStation({ ops: Array(81).fill(ops[0]), answer }, id));
    const d = fresh('us2', id);
    d.station = w;
    const restored = importDraft(jsonDraft(d), 'us2', id);
    assert.deepEqual(restored.station, w);
    const unit = assignableUnits('us2').find((u) => u.id === id)!;
    const body = strFromU8(unzipSync(report(restored, unit))['word/document.xml']);
    assert(body.includes('Dnevnik izvedenih pokusa'));
    assert(body.includes(id.startsWith('Z') ? 'HTTP 201' : 'preklapanja') || body.includes('izmjereno'));
  }
  assert.throws(() => readStation({ ops: [light(2, 100)], answer: '' }, 'Z5.1'));
});
test('Every 90-minute pilot opens under the correct edition and frozen school rubric', () => {
  assert.equal(Object.keys(lessons).length + 1, 20);
  for (const track of ['iot', 'us'])
    for (const id of forTrack(track))
      for (const target of ['micropython', 's3-cpp']) {
        const p = starter(track, id, target),
          key = track + '/' + parent[id],
          base = collectionProfile(key);
        const profile = nativeProfile(track, id, base);
        assert.deepEqual(
          registry.profiles.find((r) => r.id === profile.id),
          profile,
        );
        assert.equal(nativeId(p), id);
        assert.equal(projectCollectionVersion(key, p, profile.id), base.contract.version);
        assert.equal(
          profile.criteria.reduce((s, c) => s + c.maxPoints, 0),
          10,
        );
      }
  const w = readSheet(starter('iot', 'IO1-13'));
  assert.deepEqual(samples(w, 2), [4]);
  assert.deepEqual(samples(w, 3), []);
  assert.deepEqual(
    pollTrace(3).map((r) => r.id),
    ['—', 'M2', 'M3'],
  );
});

test('REST evidence preserves request direction, both invalid fields, and the original sample on a later GET',()=>{
  const rows=restTrace([send(300),{...send(200,106),temp:-41},get('P1-2'),get('P1-1')]);
  const [created,rejected,missing,found]=rows.map(exchange);
  assert.equal(created.request,'POST /mjerenja');
  assert.deepEqual(created.body,created.response);
  assert.equal(rejected.body?.vlaga_posto,106);
  assert.match(JSON.stringify(rejected.response),/Temperatura.*Vlaga/);
  assert.equal(missing.body,null);
  assert.deepEqual(missing.response,{greska:'ID nije pronađen.'});
  assert.equal(found.request,'GET /mjerenja/P1-1');
  assert.deepEqual(found.response,created.body);
  assert.deepEqual(rows.map(exchangeSummary).map(r=>r.slice(3)),[['HTTP 201','1','/mjerenja/P1-1'],['HTTP 400','1','—'],['HTTP 404','1','—'],['HTTP 200','1','—']]);
  for(const path of ['iot2','us2'] as const)for(const id of ['Z5.1','Z5.2','Z5.4']){
    const d=fresh(path,id);
    d.prediction='Odbijeni uzorak neće biti spremljen.';
    d.station={ops:rows.map(r=>r.o),answer:'1'};
    const old={...d,prediction:undefined};
    assert.deepEqual(importDraft(jsonDraft(old),path,id).station,d.station);
    assert.equal(importDraft(jsonDraft(d),path,id).prediction,d.prediction);
    const unit=assignableUnits(path).find(u=>u.id===id)!;
    const xml=strFromU8(unzipSync(report(d,unit))['word/document.xml']);
    for(const text of ['<w:tbl>',d.prediction,'POST /mjerenja','GET /mjerenja/P1-1','HTTP 404','Location','/mjerenja/P1-1','vlaga_posto','temperatura_C'])assert(xml.includes(text));
  }
});
