import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const read=path=>readFileSync(path,'utf8');
test('redovni rad bez zasebnih obrazaca; stare adrese vode do redovnog rada',()=>{
 for(const [path,href] of [['public/pilot.html','./'],['public/school-pilot.html','./school.html']]){
  const doc=new JSDOM(read(path)).window.document;
  assert.equal(doc.querySelectorAll('form,input,textarea,select,script').length,0,path);
  assert.equal(doc.querySelector('a')?.getAttribute('href'),href,path);
  assert.match(doc.querySelector('h1')?.textContent??'',/redovan rad/);
 }
 for(const name of ['pilot-form.mjs','pilot-record.mjs','school-pilot-form.mjs','school-pilot-record.mjs'])assert(!existsSync('public/'+name),name);
});
test('active navigation has no links to the retired preparation forms',()=>{
 for(const path of ['public/school.html','public/guide.html','src/app/App.tsx','src/lessons/LessonPanel.tsx','src/lessons/UrsPanel.tsx','src/putanje/Iot2Roadmap.tsx','scripts/build-urs-exports.ts'])assert(!/(?:school-)?pilot\.html|pilot-record\.mjs/.test(read(path)),path);
 assert.match(read('public/school.html'),/Redovna nastava/);
});
test('school profile does not make a pupil pilot an acceptance condition',()=>{
 const profile=JSON.parse(read('school/profile.json'));
 assert.equal(profile.features.pilotRecords,false);
 assert.equal(profile.pilot.status,'retired');
 assert.deepEqual(profile.pilot.requiredSchoolEvidence,[]);
 assert(profile.features.assignments&&profile.features.submissions&&profile.features.officialGrading);
});
