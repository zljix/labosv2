import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {schoolProfile} from '../src/grade4/rubrics.js';
import schedule from '../src/putanje/grade4.json' with {type:'json'};
import guides from '../src/grade4/studyGuides.json' with {type:'json'};
import registry from '../school/grader/profiles.json' with {type:'json'};
import {studyFor} from '../src/grade4/study.ts';

const r4 = /^PLC(0[1-5]|10)$/;
const profiles = new Map(registry.profiles.map(p=>[p.id,p]));
const audit = readFileSync('docs/revizija-dvosata.md','utf8');
const ordered = path => schedule.filter(l=>l[path] && l.kind!=='postaja').sort((a,b)=>a[path]-b[path]);
for (const [path, title, size] of [['iot2','IoT 2',84],['us2','US 2',78]]) {
  test(title+' · svaki dvosat ima uputu, dokaz, pojedinačni nalaz i nepromijenjenu rubriku',()=>{
    const lessons = ordered(path);
    assert.equal(lessons.length,size);
    const lines = audit.split('## '+title+'\n')[1].split('\n## ')[0].split('\n').filter(l=>/^\| \d+ \|/.test(l));
    assert.equal(lines.length,size);
    for(const [index,l] of lessons.entries()) {
      const g = studyFor(path,l.id);
      assert.equal(l[path],index+1);
      assert.ok(g,l.id);
      for(const field of ['before','a','b','check']) assert.ok(g[field]?.trim().length>20,l.id+' '+field);
      assert.notEqual(g.a,g.b);
      assert.ok(lines[index].startsWith('| '+(index+1)+' | **'+l.id+'**'));
      assert.ok(lines[index].includes(g.check.replaceAll('|','\\|')),l.id);
      assert.equal(Boolean(g.us),path==='us2' && l.id.startsWith('Z'));
      if (g.us) assert.ok(lines[index].includes(g.us));
      const key = (r4.test(l.id)?'plc-r4':path)+'/'+l.id;
      const expected = r4.test(l.id) ? undefined : schoolProfile(path,l.id,l.title);
      const p = profiles.get(expected?.id ?? '27A-'+l.id+'@1');
      assert.equal(p?.taskKey,key);
      if (expected) assert.deepEqual(expected.criteria,p.criteria,key);
      assert.equal(p.criteria.reduce((n,c)=>n+c.maxPoints,0),10,key);
      assert.ok(lines[index].includes('`'+p.id+'` · '+p.criteria.map(c=>c.maxPoints).join(' + ')), key);
    }
  });
}
test('Jedinstvene upute, zaseban prijenos u US 2 i očuvana povijest',()=>{
  const keys = new Set([...ordered('iot2'),...ordered('us2')].map(l=>l.id));
  assert.equal(keys.size,132);
  assert.deepEqual(new Set(Object.keys(guides)),keys);
  for(const field of ['a','b','check']) assert.equal(new Set(Object.values(guides).map(g=>g[field])).size,keys.size);
  assert.notEqual(studyFor('iot2','Z3.5').task,studyFor('us2','Z3.5').task);
  for(const lesson of schedule.filter(l=>l.kind==='postaja')) assert.equal(studyFor('us2',lesson.id),undefined);
  assert.equal(registry.profiles.filter(p=>p.kind==='plc-panel-r5').length,6);
  assert.equal(new Set(registry.profiles.filter(p=>p.taskKey.startsWith('plc-r4/')).map(p=>p.taskKey)).size,10);
  assert.equal(studyFor('us2','PLC06'),undefined);
  assert.ok(profiles.has('29C-us2-Z2.2@1') && profiles.has('30A-us2-Z2.2@1'));
});

test('I10.1 · pri istom očitanju i vremenu razlikuje se samo oznaka čvora', async () => {
  const {iotPracticum} = await import('../src/grade4/iotPracticum.ts');
  const [a,b] = iotPracticum['I10.1'].setups.map(s=>s.request);
  assert.equal(a.metoda,'POST');
  assert.equal(b.metoda,'POST');
  const first = JSON.parse(a.tekst), second = JSON.parse(b.tekst);
  assert.equal(first.uredaj,'P1');
  assert.deepEqual(second,{...first,uredaj:'P2'});
});
