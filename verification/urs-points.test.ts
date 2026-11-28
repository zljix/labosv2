import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assessCollection, collectionProfile, projectCollectionVersion } from '../src/grading/collections';
import { collectionScores } from '../src/grading/CollectionScores';
import { rubricVersion, ursRubrics, type PartialLab } from '../src/grading/ursRubrics';
import { labSupportSnapshot } from '../src/grading/snapshot';
import { savedSupport } from '../src/lessons/CaptureButtons';
import { hardwareConditions } from '../src/grading/ursMeasurements';
import { sensorConditions } from '../src/grading/ursSensors';
import { sensorLab } from '../src/grading/sensorLabs';
import type { Stage } from '../src/grading/replay';
import type { Project } from '../src/project/model';
import registry from '../school/grader/profiles.json';

function starter(id: PartialLab): Project {
  const target = id === 'LV16' ? 'micropython' : 'nano';
  return JSON.parse(readFileSync('.build/school-catalog/urs-lv-' + id + '-' + target + '.json', 'utf8'));
}
test('all URS worksheets pin ten one-point tests and retain earlier school contracts', async () => {
  for (const id of Object.keys(ursRubrics) as PartialLab[]) {
    const key = 'urs-lv/' + id,
      version = rubricVersion(id),
      p = starter(id),
      prof = collectionProfile(key);
    assert.equal(projectCollectionVersion(key, p), version);
    assert.deepEqual(
      registry.profiles.find((row) => row.id === prof.id),
      prof
    );
    assert.deepEqual(
      prof.criteria.map((c) => c.maxPoints),
      Array(10).fill(1)
    );
    for (let v = 1; v < version; v++) {
      const old = collectionProfile(key, v);
      assert.equal(projectCollectionVersion(key, p, old.id), v);
      assert.deepEqual(
        registry.profiles.find((row) => row.id === old.id),
        old
      );
      assert.deepEqual(
        old.criteria.map((c) => c.maxPoints),
        [3, 3, 4]
      );
    }
    for (const n of [1, 2, 3]) {
      p.files['P' + n + '-program.txt'] = id === 'LV16' ? p.files['program.txt'] : p.files[p.entryFile];
      if (id === 'LV16') p.files['P' + n + '-deklaracije.txt'] = p.files['deklaracije.txt'];
    }
    p.files['P1-sklop.json'] = labSupportSnapshot(p, 'TZ');
    p.files['P2-sklop.json'] = '{';
    const calls: number[] = [];
    const r = await assessCollection(
      key,
      p,
      async (t) => {
        calls.push(t.index);
        if (t.index === 0 && ['LV02', 'LV07'].includes(id)) assert.equal(t.label, 'TZ');
        return { passed: false, conditions: [false, true, true, true], explanation: 'Mjerenje.' };
      },
      version
    );
    assert.deepEqual(calls, [0, 2]);
    assert.deepEqual(
      collectionScores(key, r.criteria, version).map((g) => [g.points, g.maxPoints]),
      [
        [2, 3],
        [0, 3],
        [3, 4]
      ]
    );
    await assert.rejects(
      assessCollection(
        key,
        p,
        async () => {
          throw Error('Nedostupan servis.');
        },
        version
      ),
      /servis/
    );
  }
});
test('revised label is stored before display name changes', () => {
  const p = starter('LV02');
  p.files['oznaka-prikaza.txt'] = 'Željka';
  assert.equal(JSON.parse(savedSupport('LV02', p, 1, 3)).displayLabel, 'Zeljka');
  assert.equal(JSON.parse(savedSupport('LV02', p, 2, 3)).displayLabel, undefined);
});
test('a constant sensor report cannot pass measured differences and a silent device earns no point', () => {
  for (const id of ['LV03', 'LV04', 'LV05'] as const)
    for (const n of [1, 2, 3]) {
      const lab = sensorLab(id, n, 7, true);
      const blank = lab.targets.map((): Stage => ({ readings: [], lines: [] }));
      assert(sensorConditions(id, n, blank, lab.targets).every((ok) => !ok));
      if (id === 'LV03' && n === 1) {
        const repeated = lab.targets.map((): Stage => ({ readings: [], lines: [{ t: 100, text: 'P1 -3' }] }));
        assert.deepEqual(sensorConditions(id, n, repeated, lab.targets), [true, false, false]);
      }
    }
});
test('STOP points require an active drive and a latched stop in each tested phase', () => {
  const stage = (pwm: number) =>
    ({
      readings: [{ t: 16, motorPwm: pwm }],
      lines: [],
      frame: { gpios: { '5': { mode: 'PWM', duty: (pwm * 65535) / 255 } } }
    }) as unknown as Stage;
  const idle = [0, 120, 0, 120, 0, 0, 0, 0, 0, 0].map(stage),
    running = [0, 120, 0, 120, 0, 120, 0, 0, 0, 0].map(stage);
  assert.deepEqual(hardwareConditions('LV14', 3, idle, 0, '', running), [true, true, true, true]);
  const recovers = [...running];
  recovers[9] = stage(120);
  assert.deepEqual(hardwareConditions('LV14', 3, idle, 0, '', recovers), [true, true, false, true]);
  assert.deepEqual(
    hardwareConditions(
      'LV14',
      3,
      idle.map(() => stage(0)),
      0,
      '',
      idle.map(() => stage(0))
    ),
    [false, false, false, false]
  );
});

test('a full series without Dallas data needs an explicit missing value and zero count', () => {
  const targets = [
    [20, 23],
    [26, null],
    [19, 16]
  ];
  const capture = (emptyMean: string): Stage[] =>
    targets.map(([lm, ds]) => {
      const row = 'UZ ' + lm + ' ' + (ds ?? 'ERR');
      const lines = Array.from({ length: 10 }, (_, i) => ({ t: 1000 * i, text: row }));
      lines.push({ t: 9001, text: 'P3 ' + lm + ' 10 ' + (ds === null ? emptyMean + ' 0' : ds + ' 10') });
      return { readings: [], lines };
    });
  assert.deepEqual(sensorConditions('LV03', 3, capture('ERR'), targets), [true, true, true, true]);
  assert.deepEqual(sensorConditions('LV03', 3, capture('nan'), targets), [true, true, false, true]);
});
