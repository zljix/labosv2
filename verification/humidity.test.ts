import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { assignableUnits, courses, humidityUnit } from '../src/grade4/catalog';
import { fresh, importDraft, jsonDraft } from '../src/grade4/drafts';
import { documentOf, schoolDraft } from '../src/grade4/school';
import { replayTrials, readTrials, assessHumidity, type Trial } from '../src/grade4/humidity';
import { report } from '../src/grade4/report';
import { criteriaFor } from '../src/grade4/rubrics.js';

const sequence: Trial[] = [
  { method: 'POST', value: 65, predictedStatus: 201, predictedCount: 1 },
  { method: 'POST', value: 0, predictedStatus: 201, predictedCount: 2 },
  { method: 'POST', value: 100, predictedStatus: 201, predictedCount: 3 },
  { method: 'POST', value: 101, predictedStatus: 400, predictedCount: 3 },
  { method: 'POST', value: -1, predictedStatus: 400, predictedCount: 3 },
  { method: 'GET', value: 2, predictedStatus: 200, predictedCount: 3 },
];
test('Z5.3 replays student predictions, boundaries, rejected writes and reads including zero', () => {
  const results = replayTrials(sequence);
  assert.deepEqual(
    results.map((r) => [r.before, r.count]),
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 3],
      [3, 3],
      [3, 3],
    ],
  );
  assert.equal(results.at(-1)?.humidity, 0);
  assert(assessHumidity(sequence, 'retained').every((c) => c.pass));
  assert(!assessHumidity(sequence, 'replaced')[3].pass);
  assert(
    !assessHumidity(
      [sequence[0], { ...sequence[5], value: 1, predictedCount: 1 }, ...sequence.slice(1, 5)],
      'retained',
    )[3].pass,
  );
  assert(
    !assessHumidity(
      sequence.map((t) => ({ ...t, predictedCount: 0 })),
      'retained',
    ).some((c) => c.pass),
  );
  assert(!assessHumidity([]).some((c) => c.pass));
  assert.deepEqual(
    criteriaFor('Z5.3').map((c) => c.maxPoints),
    [2, 3, 3, 2],
  );
  assert.equal(replayTrials([{ ...sequence[5], value: 99 }])[0].status, 404);
  assert.throws(() => readTrials([{ ...sequence[5], value: NaN }]));
  assert.throws(() => readTrials(Array(101).fill(sequence[0])));
  assert.deepEqual(readTrials(sequence.map((t) => ({ ...t, status: 999, pass: true }))), sequence);
});
test('Z5.3 resumes separately in each path, round trips school and Word, retains the parent fund', () => {
  for (const path of ['iot2', 'us2'] as const) {
    const parent = fresh(path, 'Z5'),
      draft = fresh(path, 'Z5.3');
    assert(courses[path].some((u) => u.id === 'Z5' && u.sim === 8));
    assert(!courses[path].includes(humidityUnit));
    assert(assignableUnits(path).includes(humidityUnit));
    Object.assign(draft, {
      trials: sequence,
      interpretation: 'retained',
      note: 'Redci 2 i 6 prikazuju isti uzorak.',
    });
    assert.deepEqual(schoolDraft(documentOf(draft, 'copy')), draft);
    assert.deepEqual(importDraft(jsonDraft(parent), path, 'Z5'), parent);
    assert.throws(() => importDraft(jsonDraft(draft), path, 'Z5'));
    const xml = strFromU8(unzipSync(report(draft, humidityUnit))['word/document.xml']);
    for (const text of ['ID 2, vlaga 0 %', 'HTTP 400', 'Redci 2 i 6', '90 min']) assert(xml.includes(text));
  }
});
