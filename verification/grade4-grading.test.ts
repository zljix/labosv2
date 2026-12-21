import { iotPracticum } from '../src/grade4/iotPracticum';
import test from 'node:test';
import assert from 'node:assert/strict';
import registry from '../school/grader/profiles.json';
import { gradeJob, digest } from '../school/grader/official';
import { contractDigest, publishedRubric } from '../school/grader/contract';
import { fresh, type Draft } from '../src/grade4/drafts';
import { documentOf } from '../src/grade4/school';
import { courses, type PathId } from '../src/grade4/catalog';
import { apiSource, modelSource, ormSource } from '../src/grade4/web-source';
import { scenarios, sequenceInputs } from '../src/grade4/scenarios';
import { capture } from '../src/grade4/experiments';
import { schoolProfile } from '../src/grade4/rubrics.js';

const root = process.cwd();
function job(d: Draft, seed = 'c1'.repeat(32)) {
  const profile = registry.profiles.find((p) => p.taskKey === d.path + '/' + d.unit)!;
  const rubric = publishedRubric(profile),
    projectJson = JSON.stringify(documentOf(d, 'document-test'));
  return {
    format: 'labosv2-grading-job',
    version: 2,
    jobId: 3,
    attemptId: 4,
    revision: 2,
    profileId: profile.id,
    checkerVersion: profile.checkerVersion,
    target: 'postaja4',
    taskKey: profile.taskKey,
    seed,
    projectJson,
    snapshotHash: digest(projectJson),
    rubric,
    rubricHash: '1'.repeat(64),
    rubricDigest: contractDigest(rubric),
    contractHash: contractDigest(profile.contract),
  };
}
const readings = `const rep=baza.getRepository("Mjerenje"),dev=baza.getRepository("Uredaj");
  await dev.save({id:"P3",naziv:"Vrt"});
  for(const [id,value,time] of [["P1",22,1000],["P2",28,2000],["P1",23,3000]]){
    await rep.save(rep.create({uredaj:await dev.findOneByOrFail({id}),vrijednost:value,jedinica:"°C",vrijeme:time}));
  }
  const range=(from,to)=>rep.createQueryBuilder("m").innerJoin("m.uredaj","u").where("u.id = :id",{id:"P1"}).andWhere("m.vrijeme BETWEEN :from AND :to",{from,to}).getMany();
  return {uredaj:"P1",od:900,do:1200,raspon:await range(900,1200),prazan:await range(4000,5000)};`;
function reference(path: PathId, id: string): Draft {
  const d = fresh(path, id);
  if (!id.startsWith('I')) {
    const seq = sequenceInputs(scenarios[id]),
      initial = d.source;
    if (id === 'Z1') d.source = d.source.replace('u.x <= 250', 'u.x <= 275');
    if (id === 'Z2') d.source = d.source.replace('u.temperatura <= 85', 'u.temperatura <= 60');
    if (id === 'Z3')
      d.source = d.source.replace(
        'naredba === "uključi svjetlo"',
        '["uključi svjetlo","upali svjetlo"].includes(naredba)',
      );
    if (id === 'U6') d.source = scenarios.U5.source;
    const a = ['U6', 'U9'].includes(id) ? seq : seq.slice(0, 1);
    d.experiments = {
      A: { kind: 'koraci', source: initial, inputs: a },
      B: {
        kind: 'koraci',
        source: d.source,
        inputs: id === 'U9' ? seq.map((v) => ({ ...v, histereza: 12 })) : seq,
      },
    };
  } else {
    d.experiments = { A: capture(d) };
    d.api = apiSource;
    if (id === 'I1' || id === 'I3') d.orm = readings;
    if (id === 'I2') d.model = modelSource.replace('type: "real"', 'type: "real", name: "izmjereno"');
    if (id === 'I4')
      d.model = modelSource.replace(
        'naziv: { type: String }',
        'naziv: { type: String }, lokacija: {type:String,default:"škola"}',
      );
    if (id === 'I5')
      d.orm =
        'const rep=baza.getRepository("Mjerenje");const red=await rep.findOneByOrFail({id:1});red.vrijednost+=2;await rep.save(red);return red;';
    if (id === 'I9')
      d.api = apiSource.replace(
        '  const adresa =',
        `  if(zahtjev.putanja==="/vlaga"){
      const rep=baza.getRepository("Mjerenje");
      if(zahtjev.metoda==="GET")return {status:200,tijelo:(await rep.find({where:{jedinica:"%"},relations:{uredaj:true}})).map(izlaz)};
      const p=JSON.parse(zahtjev.tekst);
      if(p.jedinica!=="%"||typeof p.vrijednost!=="number"||p.vrijednost<0||p.vrijednost>100)return {status:400};
      const uredaj=await baza.getRepository("Uredaj").findOneByOrFail({id:p.uredaj});
      return {status:201,tijelo:izlaz(await rep.save(rep.create({...p,uredaj})))};
    }
    const adresa =`,
      );
    d.request = { metoda: 'GET', putanja: '/mjerenja/1', tekst: '' };
    d.experiments.B = capture(d);
  }
  return d;
}
test(
  'all 35 published assignments grade reproducible student solutions on the installed isolated worker',
  { timeout: 240000 },
  async () => {
    for (const path of ['iot2', 'us2'] as const)
      for (const unit of courses[path]) {
        const d = reference(path, unit.id),
          j = job(d);
        assert.deepEqual(
          registry.profiles.find((p) => p.id === j.profileId),
          schoolProfile(path, unit.id, unit.title),
        );
        const r = await gradeJob(j, { root });
        assert.equal(r.status, 'evaluated', j.taskKey + ' ' + JSON.stringify(r));
        assert.equal(r.points, 10, j.taskKey + ' ' + JSON.stringify(r.criteria));
        assert.deepEqual(
          r.criteria.map((c: any) => c.points),
          [3, 3, 2, 2],
        );
      }
  },
);
test('a blank starter has zero, a single trial earns at most three and changed traces must reproduce a measured outcome', async () => {
  const d = reference('us2', 'U2'),
    saved = d.experiments!;
  d.experiments = {};
  const empty = job(d);
  const raw = JSON.parse(empty.projectJson);
  raw.work.checks = [{ pass: true, points: 10 }];
  raw.work.frames = [{ output: { broj: 99 } }];
  raw.work.bytes = 'ne koristi se';
  empty.projectJson = JSON.stringify(raw);
  empty.snapshotHash = digest(empty.projectJson);
  assert.equal((await gradeJob(empty, { root })).points, 0);
  d.experiments = { A: saved.A };
  assert.equal((await gradeJob(job(d), { root })).points, 3);
  d.experiments = { A: saved.A, B: saved.A };
  assert.equal((await gradeJob(job(d), { root })).points, 3);
  d.experiments = saved;
  d.source += '\n// nova revizija';
  assert.equal((await gradeJob(job(d), { root })).points, 3);
  const a = reference('us2', 'U9');
  if (a.experiments?.B?.kind === 'koraci')
    a.experiments.B.inputs = a.experiments.B.inputs.map((v) => ({ ...v, histereza: 1 }));
  const r = await gradeJob(job(a), { root });
  assert.equal(r.status, 'evaluated');
  assert.equal(r.criteria[3].points, 0);
});
test('fresh SQL data, rejected requests and frozen contracts determine official points on multiple seeds', async () => {
  const d = reference('iot2', 'I8');
  for (const seed of ['23', '9e']) {
    const good = await gradeJob(job(d, seed.repeat(32)), { root });
    assert.equal(good.points, 10);
  }
  d.api = d.api.replace('ulaz.vrijednost > 85', 'ulaz.vrijednost > 140');
  d.experiments!.B = capture(d);
  const bad = await gradeJob(job(d), { root });
  assert.equal(bad.status, 'evaluated');
  assert.equal(bad.criteria[1].points, 0);
  assert(bad.points < 10);
  const j = job(d);
  assert.equal((await gradeJob({ ...j, contractHash: '0'.repeat(64) }, { root })).status, 'unsupported');
  const limits = reference('us2', 'U2');
  limits.source = 'function korak() { while (true) {} }';
  const limit = await gradeJob(job(limits), { root });
  assert.equal(limit.status, 'execution_limit');
  assert.equal(limit.points, null);
  limits.source = 'function korak( {';
  const syntax = await gradeJob(job(limits), { root });
  assert.equal(syntax.status, 'program_error');
  assert.equal(syntax.points, 0);
});

test('I2.2 · dvije upute iz praktikuma donose punu provjeru stranoga ključa', async () => {
  const d = fresh('iot2', 'I2.2');
  const lesson = iotPracticum[d.unit];
  const [valid, invalid] = lesson.setups;
  assert.ok(lesson.investigate.includes(invalid.label) && lesson.investigate.includes(valid.label));
  assert.ok(lesson.investigate.indexOf(invalid.label) < lesson.investigate.indexOf(valid.label));
  assert.ok(invalid.orm && valid.orm);
  d.orm = invalid.orm;
  const A = capture(d);
  d.orm = valid.orm;
  d.experiments = { A, B: capture(d) };
  const full = await gradeJob(job(d), {root});
  assert.equal(full.points, 10, JSON.stringify(full.criteria));
  d.experiments = { A };
  const incomplete = await gradeJob(job(d), {root});
  assert.ok(typeof incomplete.points === 'number' && incomplete.points < 10);
});
