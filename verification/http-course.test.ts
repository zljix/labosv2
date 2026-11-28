import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeJob } from '../school/grader/official';
import { collectionProfile } from '../src/grading/collections';
import { comparisonConditions, timingConditions, wordExcerpt, readRecipe } from '../src/network/httpLab';
import { trialFile, responseFile } from '../src/grading/snapshot';
import { jobFor } from './school-contract-fixture';
import { boardView, courseStarter, prepareCourseWork } from './http-course-fixture';
import type { Project } from '../src/project/model';
import { cleanCollectionSources } from '../src/platform/collectionPrivacy';

for (const target of ['micropython', 's3-cpp']) {
  for (const id of ['V2.2', 'V2.3'])
    test(id + ' ' + target + ' reproduces the submitted observations and awards partial credit', async () => {
      const p = courseStarter(id, target),
        key = 'iot/' + id;
      const official = (p: Project) => gradeJob(jobFor(p, collectionProfile(key,2)), { root: process.cwd() });
      const evaluate = async (p: Project) => {
        const report = await official(p);
        assert.equal(report.status, 'evaluated', JSON.stringify(report));
        return report;
      };
      assert.equal((await evaluate(p)).points, 0);
      prepareCourseWork(p, id);
      const full = await evaluate(p);
      assert.equal(full.points, 10, JSON.stringify(full.criteria));
      assert.equal(collectionProfile(key, 1).checkerVersion, '26C.1');
      const saved = (n: number) => JSON.parse(p.files[trialFile(n)]);
      const capture = saved(0),
        program = structuredClone(p);
      const v = boardView(program, capture.network);
      if (id === 'V2.2') {
        assert.deepEqual(timingConditions(v, 0), [true, true, true, true, false, true]);
        const partial = structuredClone(p);
        const b = saved(1);
        const calc = b.network.actions.find((a: any) => a.kind === 'intervals');
        calc.second = calc.second + 500;
        partial.files[trialFile(1)] = JSON.stringify(b);
        delete partial.files[responseFile];
        assert.equal((await evaluate(partial)).points, 7); // A wrong subtraction affects only that gap, independently of the restored interval.
        const reused = structuredClone(p);
        reused.files[trialFile(2)] = reused.files[trialFile(0)];
        assert.equal((await evaluate(reused)).points, 8);
        const third = saved(2);
        third.files['secrets.py'] = 'WIFI_PASSWORD = "secret"';
        p.files[trialFile(2)] = JSON.stringify(third);
        p.files['pokus-povratak-build.json'] = 'untrusted';
        cleanCollectionSources(p);
        assert(!p.files[trialFile(2)].includes('"secret"'));
        assert.equal(p.files['pokus-povratak-build.json'], undefined);
        assert(wordExcerpt(v).includes('Moj izračun'));
      } else {
        assert.deepEqual(comparisonConditions(v), [true, true, true, true, true]);
        assert(wordExcerpt(v).includes(target === 'micropython' ? 'POST /api/update' : 'POST /api/state'));
        assert(!wordExcerpt(v).includes('UCIONICA'));
        assert(!wordExcerpt(v).includes('761234900182fabc'));
        const wrong = structuredClone(p);
        const last = capture.network.actions.at(-1);
        last.line = 1;
        wrong.files[trialFile(0)] = JSON.stringify(capture);
        assert.equal((await evaluate(wrong)).points, 8);
        delete wrong.files[trialFile(1)];
        assert.equal((await evaluate(wrong)).points, 5);
        assert.equal(readRecipe({ ...capture.network, exercise: 'V2.1' }, p), undefined);
      }
    });
}

test('switching HTTP and MQTT preserves student edits in both entry files and the HTTP adapter', async () => {
  const { switchComparisonProgram } = await import('../src/network/coursePrograms');
  const { readFile } = await import('node:fs/promises');
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const path = String(input).split('/pokusi/')[1];
    if (!path || path.includes('..')) throw Error('Invalid fixture path');
    return new Response(await readFile('public/pokusi/' + path));
  };
  try {
    for (const target of ['micropython', 's3-cpp']) {
      const p = courseStarter('V2.3', target);
      const adapter = target === 'micropython' ? 'mreza.py' : 'mreza.h';
      const comment = target === 'micropython' ? '\n# ' : '\n// ';
      p.files[p.entryFile] += comment + 'moj HTTP';
      p.files[adapter] += comment + 'moja veza';
      p.files = await switchComparisonProgram(p, 'mqtt');
      assert(!p.files[adapter]);
      assert(p.files[p.entryFile].includes('"MQTT"'));
      p.files[p.entryFile] += comment + 'moj MQTT';
      p.files = await switchComparisonProgram(p, 'http');
      assert(p.files[adapter].endsWith('moja veza'));
      assert(p.files[p.entryFile].endsWith('moj HTTP'));
      p.files = await switchComparisonProgram(p, 'mqtt');
      assert(p.files[p.entryFile].endsWith('moj MQTT'));
      if (target === 's3-cpp') assert(!p.files['s3-build.json']);
    }
  } finally {
    globalThis.fetch = oldFetch;
  }
});
