import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pilotChecks,createPilotRecord,importPilotRecord} from '../public/pilot-record.mjs';
const config={lessons:['V1','gpio/button','spi/spiDashboard','storage/sdFiles','radio/radio'],appVersion:JSON.parse(readFileSync('package.json','utf8')).version};
const stamp='2026-11-14T14:30:00.000Z';
const draft=()=>({participant:'',date:'',appVersion:config.appVersion,computer:'',browser:'',minutes:'',assistance:'',issues:'',measurements:'',conclusion:'',recordKind:'unselected',input:'Miš i tipkovnica',target:'s3-cpp',peer:'none',outcome:'unconfirmed',offlineMethod:'untried',lesson:'V1',...Object.fromEntries(pilotChecks.map(k=>[k,false]))});
const completed=()=>({...draft(),recordKind:'pupil',participant:'U01',date:'2026-11-14',computer:'i5, 8 GB, Windows',browser:'Chrome — stvarna inačica',minutes:'12.5',conclusion:'Učenik je samostalno uvezao i ponovio pokus.',outcome:'independent'});
test('an empty draft round-trips without acquiring a completed outcome or checked steps',()=>{
 const r=createPilotRecord(draft(),config,stamp),restored=importPilotRecord(JSON.stringify(r),config.lessons);
 assert.equal(r.classification,'draft');assert.deepEqual(restored.observations,r.observations);assert(pilotChecks.every(k=>!r.observations[k]));
});
test('a completed outcome needs explicit scope, environment, duration and conclusion',()=>{
 assert.throws(()=>createPilotRecord({...draft(),outcome:'independent'},config,stamp),/Odaberi[\s\S]*datum[\s\S]*računalo[\s\S]*trajanje[\s\S]*zaključak/);
 const r=createPilotRecord(completed(),config,stamp);assert.equal(r.classification,'pupil');assert.equal(r.version,3);
});
test('a pupil record needs a participant code; device/development records do not invent one',()=>{
 assert.throws(()=>createPilotRecord({...completed(),participant:''},config,stamp),/oznaku učenika/);
 for(const recordKind of ['device','development']){const r=createPilotRecord({...completed(),recordKind,participant:''},config,stamp);assert.equal(r.classification,recordKind);}
});
test('assisted and blocked outcomes retain their different required observations',()=>{
 assert.throws(()=>createPilotRecord({...completed(),outcome:'assisted'},config,stamp),/pruženu pomoć/);
 assert.throws(()=>createPilotRecord({...completed(),outcome:'blocked'},config,stamp),/blokirao/);
 const r=createPilotRecord({...completed(),outcome:'blocked',issues:'Program se ne otvara.',submission:false,code:false},config,stamp);assert.equal(r.observations.outcome,'blocked');assert(!r.observations.submission);
});
test('offline claims need both a method and measured procedure, while untried drafts remain saveable',()=>{
 assert.throws(()=>createPilotRecord({...completed(),offline:true},config,stamp),/offline pokus/);
 assert.throws(()=>createPilotRecord({...completed(),offline:true,offlineMethod:'pwa'},config,stamp),/offline pokus/);
 for(const offlineMethod of ['pwa','local-http'])assert.equal(createPilotRecord({...completed(),offline:true,offlineMethod,measurements:'Pripremljeno, zatvoreno, isključena mreža, ponovno otvoreno.'},config,stamp).observations.offlineMethod,offlineMethod);
 assert.equal(createPilotRecord({...draft(),offline:true},config,stamp).classification,'draft');
});
test('radio requires an explicit peer and single-board records reject an accidental second node',()=>{
 assert.throws(()=>createPilotRecord({...completed(),lesson:'radio/radio'},config,stamp),/čvora B/);
 assert.equal(createPilotRecord({...completed(),lesson:'radio/radio',peer:'nano'},config,stamp).observations.peer,'nano');
 assert.throws(()=>createPilotRecord({...completed(),peer:'uno'},config,stamp),/samo za radio/);
});
test('v2 records retain observations and import with unknown scope and untried offline method',()=>{
 const observations=completed();delete observations.recordKind;delete observations.offlineMethod;
 const old={format:'esp32-lab-pilot',version:2,generatedForVersion:'0.12.3-beta.1',recordedAt:stamp,observations};
 const r=importPilotRecord(JSON.stringify(old),config.lessons);assert.equal(r.sourceVersion,2);assert.equal(r.observations.recordKind,'unselected');assert.equal(r.observations.outcome,'independent');assert.throws(()=>createPilotRecord(r.observations,config,stamp),/Odaberi/);
});
test('untrusted classification and extra fields cannot turn a draft/development record into pupil evidence',()=>{
 const r=createPilotRecord({...completed(),recordKind:'development',classification:'pupil'},config,stamp);r.classification='pupil';r.observations.extra='<script>unsafe()</script>';
 const restored=importPilotRecord(JSON.stringify(r),config.lessons);assert(!Object.hasOwn(restored.observations,'extra'));assert.equal(createPilotRecord(restored.observations,config,stamp).classification,'development');
});
test('text survives JSON round-trip as text, including markup and Croatian characters',()=>{
 const r=createPilotRecord({...draft(),issues:'Čćžšđ <img src=x onerror=alert(1)> & "opažanje"'},config,stamp);
 assert.equal(importPilotRecord(JSON.stringify(r),config.lessons).observations.issues,r.observations.issues);
});
test('malformed files, unsupported versions and oversized input are rejected before replacing fields',()=>{
 const valid=createPilotRecord(draft(),config,stamp);
 for(const text of ['{','null','[]',JSON.stringify({...valid,version:99}),JSON.stringify({...valid,format:'other'}),' '.repeat(131073)])assert.throws(()=>importPilotRecord(text,config.lessons));
});
test('invalid targets, unknown lessons and nonboolean step assertions are rejected',()=>{
 for(const change of [{target:'esp32-cam'},{lesson:'invented'},{stop:'true'},{input:'robot'},{offlineMethod:'emulated'}])assert.throws(()=>createPilotRecord({...draft(),...change},config,stamp));
});
test('limits and actual calendar dates are checked independently from draft completion',()=>{
 for(const change of [{date:'2026-02-30'},{date:'2026-13-01'},{minutes:'-1'},{minutes:'1000.1'},{minutes:'Infinity'},{issues:'x'.repeat(6001)}])assert.throws(()=>createPilotRecord({...draft(),...change},config,stamp));
 assert.equal(createPilotRecord({...draft(),date:'2024-02-29',minutes:'0'},config,stamp).observations.minutes,'0');
});
test('generated page exposes record recovery and all offline assets without inline legacy save code',()=>{
 const page=readFileSync('public/pilot.html','utf8');for(const id of ['restore','record-file','draft','save','status'])assert(page.includes('id="'+id+'"'));
 assert(page.includes('src="/pilot-form.mjs"'));assert(page.includes('data-app-version="'+config.appVersion+'"'));assert(!page.includes('Object.fromEntries(new FormData(form))'));
 const guide=readFileSync('public/guide.html','utf8');assert(guide.includes('ukupno '+JSON.parse(readFileSync('public/urs-catalog-summary.json','utf8')).total+' kombinacija'));assert(!guide.includes('a 33 na S3'));assert(guide.includes('id="guide-version">'+config.appVersion+'<'));
});

test('all active classroom samples require four observed phases and retain separate outcomes and repeats',async()=>{
 const {pilotSamples,measuredSample}=await import('../public/pilot-record.mjs');
 const samples={...config,lessons:pilotSamples.map(s=>s.key)};
 assert.equal(new Set(samples.lessons).size,13);
 assert(pilotSamples.every(sample => !sample.targets.includes('physical')));
 const page = readFileSync('public/pilot.html','utf8');
 assert(!page.includes('<option value="physical">'));
 assert(!page.includes('<option value="iot2/S-Z1.1">'));
 for(const sample of pilotSamples){
   const data={...completed(),lesson:sample.key,target:sample.targets[0],reading:'12,5',execution:'37.5',independent:'40',handover:'0'};
   const record=createPilotRecord(data,samples,stamp);
   assert.equal(record.version,4);
   assert.deepEqual(measuredSample(record.observations),{minutes:90,round:'initial'});
   const withMore={...record,observations:{...record.observations,minutes:'2',handover:'0.1'}};
   assert.equal(measuredSample(importPilotRecord(JSON.stringify(withMore),samples.lessons).observations).minutes,90.1);
   for(const change of [{reading:''},{reading:'1.25'},{round:'repeat'},{outcome:'assisted',assistance:'Pomoć'},{target:'invalid'}]){
     assert.throws(()=>createPilotRecord({...data,...change},samples,stamp));
   }
   for(const change of [{recordKind:'device'},{outcome:'unconfirmed'},{outcome:'blocked',issues:'Prekinuto.',helpStep:'Zadatak 2.'}]){
     assert.equal(measuredSample(createPilotRecord({...data,...change},samples,stamp).observations),null);
   }
   assert.equal(measuredSample(createPilotRecord({...data,round:'repeat',revisionNote:'Dodali smo primjer.'},samples,stamp).observations).round,'repeat');
 }
});

test('archived pilot observations open for reading and stay outside active measurement totals', async()=>{
 const {measuredSample} = await import('../public/pilot-record.mjs');
 const observations = {...completed(), lesson:'iot2/S-Z1.1', target:'physical', reading:'10', execution:'25', independent:'45', handover:'10'};
 const old = {format:'esp32-lab-pilot', version:4, generatedForVersion:'0.19.0', recordedAt:stamp, observations};
 const restored = importPilotRecord(JSON.stringify(old), config.lessons);
 assert.equal(restored.archived, true);
 assert.equal(restored.observations.minutes, '90');
 assert.equal(restored.observations.conclusion, observations.conclusion);
 assert.equal(measuredSample(restored.observations), null);
 assert.throws(() => createPilotRecord(observations, {...config, lessons:[observations.lesson]}, stamp));
 assert.throws(() => importPilotRecord(JSON.stringify({...old, observations:{...observations, target:'nano'}}), config.lessons));
});

test('temperature plans cover both school hours and distinguish missing, zero and fractional observations',async()=>{
 const {pilotSamples,phaseDifference}=await import('../public/pilot-record.mjs');
 const old=pilotSamples.filter(s=>s.key.endsWith('/Z2.2'));
 assert.deepEqual(old.map(s=>s.key),['iot2/Z2.2','us2/Z2.2']);
 for(const {plan} of old)assert.deepEqual(Object.values(plan).map(s=>s.minutes),[10,20,50,10]);
 for(const [value,expected] of [['',null],['0',-10],['10',0],['10,1',0.1],['9.9',-0.1],['bad',null]])assert.equal(phaseDifference(value,10),expected);
});

test('IoT 2 ima po jedan učionički pilot za svaku od pet cjelina',async()=>{
 const {pilotSamples}=await import('../public/pilot-record.mjs');
 for(const id of ['Z2.5','Z4.3','I4.3','I7.5','I14.3']){
   const sample=pilotSamples.find(s=>s.key==='iot2/'+id);
   assert.deepEqual(Object.values(sample.plan).map(p=>p.minutes),[10,40,25,15]);
 }
});
