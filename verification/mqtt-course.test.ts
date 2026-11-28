import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { gradeJob } from '../school/grader/official';
import { jobFor } from './school-contract-fixture';
import { collectionProfile } from '../src/grading/collections';
import { mqttConditions, mqttExcerpt } from '../src/network/mqttCourse';
import { readMqttRecipe, type MqttView, type MqttId } from '../src/network/mqttLab';
import { trialFile, responseFile } from '../src/grading/snapshot';
import { mqttStarter, mqttProgram, referenceMqtt, prepareMqttWork } from './mqtt-fixture';
import type { Project } from '../src/project/model';
function run(p: Project, r: any): MqttView {
  const job = spawnSync(process.execPath, ['--import', 'tsx', 'verification/mqtt-fixture.ts'], {
    input: JSON.stringify({ project: p, recipe: r }),
    encoding: 'utf8',
    timeout: 65000,
    maxBuffer: 5 * 1024 * 1024,
  });
  assert.equal(job.status, 0, job.stderr?.slice(-650));
  return JSON.parse(job.stdout);
}
for (const target of ['micropython', 's3-cpp'])
  for (const key of ['iot/V2.3', 'iot/V2.S', 'us/V2.S', 'iot/V2.4', 'iot/V2.5', 'iot/V2.6']) {
    test(
      'MQTT ' + key + ' ' + target + ' · spremljeni program, stvarni izlazi i školski bodovi',
      async () => {
        const id = key.split('/')[1] as MqttId,
          p = mqttStarter(key, target),
          program = id === 'V2.3' ? mqttProgram(p) : p,
          r = referenceMqtt(p, id);
        const v = run(program, r);
        const flags = mqttConditions(v);
        assert(
          flags.every(Boolean),
          JSON.stringify({
            flags,
            tickets: v.tickets.map((t) => [t.effect, t.id, t.ackLine, t.reason, t.measured]),
            pauses: v.pauses,
            rows: v.observations.map((o) => [o.seq, o.mode, o.alarm, o.fault, o.blink, o.alarmConnected]),
          }),
        );
        if (id === 'V2.5') {
          const i = v.observations.findIndex((o) => o.fault),
            error = v.observations[i],
            before = v.observations[i - 1];
          assert(
            error.blink &&
              error.alarmMemory &&
              error.sampleValue === 30 &&
              error.sampleSeq === before.sampleSeq,
          );
        }
        assert(readMqttRecipe(r, p));
        assert.equal(readMqttRecipe({ ...r, actions: [{ kind: 'stop' }, { kind: 'next' }] }, p), undefined);
        const text = mqttExcerpt(v);
        assert(text.includes('broker 1883'));
        assert(!text.includes('session_token') && !text.includes('challenge'));
        if (process.env.LAB_MQTT_EVIDENCE)
          writeFileSync(
            process.env.LAB_MQTT_EVIDENCE + '/' + key.replace('/', '_') + '_' + target + '.txt',
            text,
          );
        const profile = collectionProfile(key),
          grade = (p: Project) => gradeJob(jobFor(p, profile), { root: process.cwd() });
        assert.equal((await grade(p)).points, 0);
        prepareMqttWork(p, id);
        const full = await grade(p);
        assert.equal(full.points, 10, JSON.stringify(full));
        const index = id === 'V2.3' ? 1 : 0;
        if (key === 'iot/V2.3') {
          const cut = JSON.parse(p.files[trialFile(index)]);
          cut.mqtt.actions = cut.mqtt.actions.filter((a: any) => a.kind !== 'select');
          p.files[trialFile(index)] = JSON.stringify(cut);
          assert.equal((await grade(p)).points, 9);
          delete p.files[trialFile(index)];
          assert.equal((await grade(p)).points, 7);
        }
        if (key === 'iot/V2.5') {
          delete p.files[responseFile];
          assert.equal((await grade(p)).points, 8);
          if (target === 'micropython') {
            const cut = JSON.parse(p.files[trialFile(0)]);
            cut.files['main.py'] = cut.files['main.py'].replace(
              'LED_ALARM.value((ticks_ms() // 250) % 2 if t is None else alarm)',
              'LED_ALARM.value(0)',
            );
            p.files[trialFile(0)] = JSON.stringify(cut);
            assert((await grade(p)).points! <= 3);
          }
        }
        if (key === 'iot/V2.S' && target === 'micropython') {
          const modified = JSON.parse(p.files[trialFile(0)]);
          modified.files['main.py'] = modified.files['main.py'].replace(
            'razlog, nacin = 0, radnja',
            'razlog = 0',
          );
          p.files[trialFile(0)] = JSON.stringify(modified);
          assert((await grade(p)).points! < 8);
        }
        assert.equal(profile.checkerVersion, '26G.1');
        assert.equal(collectionProfile(key, 1).checkerVersion, '26C.1');
      },
    );
  }
test('V2.3 · stara @2 ostaje dostupna, broker odvaja oznake, prekid i stare potvrde', () => {
  const p = mqttStarter('iot/V2.3', 'micropython'),
    q = mqttProgram(p),
    r = referenceMqtt(p, 'V2.3');
  const v = run(q, r);
  assert(v.other?.restored);
  assert(!v.pauses.length);
  assert.equal(collectionProfile('iot/V2.3', 2).checkerVersion, '26F.1');
  const miss = run(q, {
    ...r,
    actions: [
      { kind: 'next' },
      { kind: 'next' },
      { kind: 'broker', on: false },
      { kind: 'next' },
      { kind: 'next' },
    ],
  });
  assert(!miss.broker && miss.local!.seq > miss.state!.seq && !miss.local!.paired);
  const unsub = structuredClone(q);
  unsub.files['mreza.py'] = unsub.files['mreza.py'].replace(
    'broker.subscribe(COMMAND)',
    'broker.subscribe(STATE)',
  );
  const disconnected = run(unsub, r);
  assert(disconnected.traffic.some((t) => t.topic.endsWith('/state')));
  assert(!disconnected.state?.online && disconnected.tickets.length === 0);
  assert.equal(readMqttRecipe({ ...r, profile: 'cpp-mqtt-1' }, p), undefined);
});

test(
  'Promijenjeni Arduino program s potvrdom bez pomaka gubi bodove za izlaz',
  { skip: !process.env.LAB_TEST_S3_ROOT },
  async () => {
    const p = mqttStarter('iot/V2.S', 's3-cpp');
    prepareMqttWork(p, 'V2.S');
    const snapshot = JSON.parse(p.files[trialFile(0)]);
    snapshot.files['main.ino'] = snapshot.files['main.ino'].replace(
      'zadnjiId = p.id; nacin = p.radnja;',
      'zadnjiId = p.id;',
    );
    p.files[trialFile(0)] = JSON.stringify(snapshot);
    const root = process.env.LAB_TEST_S3_ROOT!;
    const report = await gradeJob(jobFor(p, collectionProfile('iot/V2.S')), {
      root: process.cwd(),
      compile: true,
      s3Toolchain: root,
      clang: root + '/bin/clang++-19',
      opt: root + '/bin/wasm-opt',
    });
    assert.equal(report.status, 'evaluated', JSON.stringify(report));
    assert(report.points! < 8);
    assert.equal(report.criteria.find((c: any) => c.id === 'pocetni.3').passed, false);
  },
);
