import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gradeJob } from '../school/grader/official';
import registry from '../school/grader/profiles.json';
import { jobFor, compilerOptions } from './school-contract-fixture';
import { trackOled, oledCriteria, oledScores } from '../src/radni-listovi/oledCheck';
import type { Project } from '../src/project/model';
const profile = registry.profiles.find((p) => p.taskKey === 'izborni/OP-14')!;
function starter(target: string): Project {
  return JSON.parse(readFileSync('.build/school-catalog/OP-14-' + target + '.json', 'utf8'));
}
function frame(timeMs: number, width: number, control = [0, 64], on = true) {
  const bytes = Array(1024).fill(0);
  function paint(x: number, y: number) {
    bytes[128 * (y >> 3) + x] |= 1 << (y & 7);
  }
  for (let x = 0; x < 128; x++) {
    paint(x, 45);
    paint(x, 56);
  }
  for (let y = 46; y < 56; y++) {
    paint(0, y);
    paint(127, y);
  }
  for (let x = 2; x < 2 + width; x++) for (let y = 47; y < 55; y++) paint(x, y);
  return {
    timeMs,
    displays: { oled1: { bytes, on, powered: true, height: 64 } },
    i2cTrace: control.map((c) => ({
      timeMs,
      bus: 1,
      address: 60,
      operation: 'W',
      result: 'ACK',
      length: 2,
      bytes: [c, 0xaf],
    })),
  } as any;
}
test('Ordered stable OLED images and real command/data ACK are required', () => {
  assert.deepEqual(oledCriteria, profile.criteria);
  const check = (frames: any[]) => {
    const t = trackOled('oled1');
    for (const f of frames) t.observe(f);
    return oledScores(t.evidence).reduce((sum, c) => sum + c.points, 0);
  };
  const full = [frame(100, 8), frame(220, 8), frame(800, 16), frame(920, 16)];
  assert.equal(check(full), 10);
  assert.equal(check(full.map((f) => ({ ...f, i2cTrace: [] }))), 0);
  assert.equal(
    check(full.map((f) => ({ ...f, i2cTrace: f.i2cTrace.filter((r: any) => r.bytes[0] === 64) }))),
    0,
  );
  assert.equal(
    check([frame(0, 16), frame(200, 16), frame(500, 8), frame(650, 8), frame(900, 16), frame(1100, 16)]),
    6,
  );
  assert.equal(check([frame(0, 8), frame(90, 8), frame(120, 16), frame(300, 16)]), 2);
  assert.equal(check([frame(0, 8), frame(200, 8), frame(2980, 16), frame(3120, 16)]), 6);
  assert.equal(
    check(full.map((f) => ({ ...f, displays: { oled1: { ...f.displays.oled1, on: false } } }))),
    0,
  );
});
for (const target of ['uno', 'nano']) {
  test('OP-14 ' + target + ' replays the starter firmware and refuses stale HEX', async () => {
    const p = starter(target);
    const run = () => gradeJob(jobFor(p, profile), { root: process.cwd() });
    const result = await run();
    assert.equal(result.status, 'evaluated', JSON.stringify(result));
    assert.equal(result.points, 2, JSON.stringify(result));
    assert.equal(result.samples[0].command.address, 60);
    assert.equal(result.samples[0].data.bytes[0], 64);
    if (p.circuit.kind !== 'editable') throw Error('editable');
    p.circuit.components.find((c) => c.kind === 'ssd1306')!.properties.address = 61;
    assert.equal((await run()).points, 0);
    p.files['main.ino'] += '\n// nova inačica';
    assert.equal((await run()).status, 'unsupported');
  });
  test(
    'OP-14 ' + target + ' compiles and grades changed pupil source',
    { skip: !process.env.LAB_ARDUINO_CLI },
    async () => {
      const p = starter(target);
      p.files['main.ino'] = p.files['main.ino'].replace('broj % 125', '(broj % 2 == 0 ? 8 : 16)');
      const r = await gradeJob(jobFor(p, profile), compilerOptions());
      assert.equal(r.status, 'evaluated', JSON.stringify(r));
      assert.equal(r.points, 10, JSON.stringify(r));
      if (target === 'uno') {
        p.files['main.ino'] = p.files['main.ino'].replace('(broj % 2 == 0 ? 8 : 16)', '8');
        const partial = await gradeJob(jobFor(p, profile), compilerOptions());
        assert.equal(partial.status, 'evaluated', JSON.stringify(partial));
        assert.equal(partial.points, 6, JSON.stringify(partial));
      }
    },
  );
}
