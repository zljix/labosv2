import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import type { SchoolWorkState } from '../src/platform/schoolSync';
import type { Project } from '../src/project/model';
import { responseFile, trialFile, trialSnapshot } from '../src/grading/snapshot';
import { networkSubmission, readEvidence, readEvidenceRows } from '../src/network/submissionEvidence';
import { SchoolNetworkEvidence } from '../src/platform/SchoolNetworkEvidence';
import { SeriesPicker, useSeriesCapture } from '../src/network/SeriesCapture';
import { newRecipe, httpProfile } from '../src/network/httpLab';
import { courseStarter, writeCapture } from './http-course-fixture';
import { stationStarter, prepareStationWork } from './station-fixture';
import { mqttStarter, mqttProgram, prepareMqttWork } from './mqtt-fixture';

function work(key: string, project: Project, profileVersion?: number): SchoolWorkState {
  const [set,lessonId] = key.split('/');
  const target = project.language === 'micropython' ? 'micropython' : 's3-cpp';
  const savedAt = '2026-11-28T10:00:00Z';
  return {
    attempt:{id:17, assignmentId:2, studentId:3, revision:4, status:'locked', savedAt},
    student:{id:3, username:'ucenik.test', displayName:'Učenik testa'},
    snapshot:{project, revision:4, savedAt, contentHash:'test'},
    assignment:{target,task:{definition:{set,lessonId},rubric:{
      profileId:profileVersion ? '26C-' + set + '-' + lessonId + '@' + profileVersion : undefined,
    }}},
  };
}

function knownPlan(w: SchoolWorkState) {
  const plan = networkSubmission(w);
  assert(plan && plan !== 'unsupported');
  return plan;
}

test('Objavljene mrežne dodjele imaju odgovarajući broj pokusa i postojeći Word u oba jezika', () => {
  let targets = 0;
  for (const [track, ids] of [
    ['iot',['V2.1','V2.2','V2.3','V2.S','V2.4','V2.5','V2.6','V4.4','V4.5','V4.6']],
    ['us',['V2.S','V4.4','V4.5','V4.6']],
  ] as const) for (const id of ids) for (const target of ['micropython','s3-cpp']) {
    const key=track+'/'+id, dir=id.replace('.','_'), language=target==='micropython'?'MicroPython':'Arduino';
    const p: Project=JSON.parse(readFileSync('.build/school-catalog/'+track+'-'+dir+'-'+target+'.json','utf8'));
    const versions=id==='V2.3'?[1,2,3]:[1,2];
    for (const version of versions) {
      const view=knownPlan(work(key,p,version));
      const guide=version===1?'v14':id.startsWith('V4.')?'v17':['V2.1','V2.2'].includes(id)||id==='V2.3'&&version===2?'v15':'v16';
      assert.equal(view.guide,guide,key);
      assert.equal(view.slots.length,version===1||id==='V2.3'?2:id==='V2.2'||id==='V4.6'?3:1,key);
      assert(existsSync('public/zbirke/'+dir+'/LV_'+dir+'_'+language+'_'+guide+'.docx'),key);
    }
    assert.equal(knownPlan(work(key,p)).guide,knownPlan(work(key,p,versions.at(-1))).guide);
    targets++;
  }
  assert.equal(targets,28);
});

test('Sadržaj odabrane revizije prikazuje treću seriju, netočno uparivanje, nepotpun zapis i izostanak snimke', () => {
  const p=courseStarter('V2.2','micropython');
  const record=(i:number)=>writeCapture(p,i,p,newRecipe(httpProfile(p),'123456789abcdef'+i,'V2.2'));
  record(0); record(2);
  p.files['mrezna-serija-0.txt']='UZORAK <2> & LED';
  p.files['mrezna-serija-1.txt']='Zaostali nepovezani tekst';
  p.files[responseFile]='1';
  const w=work('iot/V2.2',p,2), plan=knownPlan(w);
  const read=(i:number)=>readEvidence(p,plan.slots[i],i,'V2.2');
  assert.equal(read(1).status,'missing');
  assert.deepEqual(read(2),{status:'saved',boot:'123456789abcdef2',excerpt:undefined});
  const html=()=>renderToStaticMarkup(<SchoolNetworkEvidence work={w}/>);
  assert(html().includes('Pokusi u reviziji 4'));
  assert.match(html(),/Povratak na 2000 ms/);
  assert.match(html(),/UZORAK &lt;2&gt; &amp; LED/);
  assert.match(html(),/bez tekstualnog isječka/);
  assert(!html().includes('Zaostali nepovezani tekst'));
  p.files[trialFile(1)]='{'; assert.equal(read(1).status,'unreadable');
  const different=JSON.parse(p.files[trialFile(2)]);
  different.network.exercise='V2.1';p.files[trialFile(2)]=JSON.stringify(different);
  assert.equal(read(2).status,'unreadable');
  assert.match(html(),/nečitljiva ili neodgovarajuća snimka/);
});

test('Stari MQTT ispis, A/B/C i zaključak prate snimku točne revizije', () => {
  const old=courseStarter('V2.3','micropython'), current=work('iot/V2.3',old,2);
  old.files[trialFile(1)]=trialSnapshot(old);
  old.files['izmijenjeni-pokus.txt']='Stari lokalni MQTT ispis';
  old.files['mqtt-isjecak.txt']='Tekst neke druge izvedbe';
  const html=renderToStaticMarkup(<SchoolNetworkEvidence work={current}/>);
  assert(html.includes('Lokalni MQTT model') && html.includes('Stari lokalni MQTT ispis'));
  assert(!html.includes('Tekst neke druge izvedbe'));
  const station=stationStarter('us','V4.6','s3-cpp');
  prepareStationWork(station,'V4.6');
  delete station.files[trialFile(1)];
  station.files['zakljucak.txt']='LED nakon potvrde';
  const result=renderToStaticMarkup(<SchoolNetworkEvidence work={work('us/V4.6',station,2)}/>);
  assert.match(result,/Inačica B · promijenjeni prag<\/b> · nedostaje snimka/);
  assert.match(result,/Inačica C · obnovljeni prag<\/b> · snimka spremljena/);
  assert(result.includes('LED nakon potvrde'));
  const newer=work('iot/V2.3',old,4);
  assert.equal(networkSubmission(newer),'unsupported');
  assert(!renderToStaticMarkup(<SchoolNetworkEvidence work={newer}/>).includes('Lokalni MQTT model'));
  assert.equal(networkSubmission(work('us/V3.7',old,1)),undefined);
});

test('Usporedba HTTP i MQTT zapisa vrijedi u oba jezika i nakon promjene aktivnog programa', () => {
  for (const target of ['micropython','s3-cpp']) {
    const p=mqttStarter('iot/V2.3',target);
    prepareMqttWork(p,'V2.3');
    p.files['http-isjecak.txt']='Učenički HTTP zapis';
    p.files['mqtt-isjecak.txt']='Učenički MQTT zapis';
    const active=mqttProgram(p);
    const w=work('iot/V2.3',active,3),plan=knownPlan(w);
    for(const [i,capture] of plan.slots.entries()) {
      const record=readEvidence(active,capture,i,'V2.3');
      assert(record.status==='saved',target+'/'+capture.label);
      assert.equal(record.excerpt,active.files[capture.file]);
    }
    const single=mqttStarter('us/V2.S',target);
    prepareMqttWork(single,'V2.S');
    const singlePlan=knownPlan(work('us/V2.S',single,2));
    assert.equal(singlePlan.slots.length,1);
    assert.equal(readEvidence(single,singlePlan.slots[0],0,'V2.S').status,'saved');
  }
});

test('U staroj predaji ista oznaka pokretanja povezuje snimke, dok svaka zadržava svoj izvorni isječak', () => {
  for (const target of ['micropython', 's3-cpp']) {
    for (const key of ['iot/V2.2', 'iot/V4.6', 'us/V4.6']) {
      const [track, exercise] = key.split('/');
      const project = exercise === 'V2.2' ? courseStarter('V2.2', target) : stationStarter(track, exercise, target);
      if (exercise === 'V2.2') {
        for (let i = 0; i < 3; i++) writeCapture(project, i, project, newRecipe(httpProfile(project), 'aaaaaaaaabcdef0' + i, 'V2.2'));
      } else prepareStationWork(project, 'V4.6');
      const w = work(key, project, 2), plan = knownPlan(w);
      const read = () => readEvidenceRows(project, plan.slots, exercise);
      const separate = project.files[trialFile(2)];
      project.files[trialFile(2)] = project.files[trialFile(0)];
      project.files[plan.slots[2].file] = 'Izvorno opažanje učenika za treći pokus.';
      const unchanged = JSON.stringify(project.files);
      const rows = read(), last = rows[2];
      assert(last.status === 'saved' && last.sameRunAs === plan.slots[0].label);
      assert(rows.slice(0, 2).every(r => r.status === 'saved' && !r.sameRunAs));
      const html = renderToStaticMarkup(<SchoolNetworkEvidence work={w}/>);
      assert(html.includes('isto pokretanje kao „' + plan.slots[0].label + '”'));
      assert(html.includes('Izvorno opažanje učenika za treći pokus.'));
      assert.equal(JSON.stringify(project.files), unchanged);
      project.files[trialFile(2)] = separate;
      assert(read().every(r => r.status === 'saved' && !r.sameRunAs));
      project.files[trialFile(0)] = '{';
      assert.equal(read()[0].status, 'unreadable');
      assert(read().slice(1).every(r => r.status === 'saved' && !r.sameRunAs));
    }
  }
});

test('Birač V4.6 predlaže prazan dio, dopušta dopunu i traži izbor pri zamjeni popunjene snimke', async t => {
  const {JSDOM} = await import('jsdom');
  const dom = new JSDOM('<div id="test"></div>');
  const previous = {window:globalThis.window, document:globalThis.document,
    IS_REACT_ACT_ENVIRONMENT:(globalThis as any).IS_REACT_ACT_ENVIRONMENT};
  Object.assign(globalThis, {window:dom.window, document:dom.window.document, IS_REACT_ACT_ENVIRONMENT:true});
  const {createRoot} = await import('react-dom/client');
  const root = createRoot(document.getElementById('test')!);
  t.after(async () => {await React.act(() => root.unmount()); Object.assign(globalThis, previous); dom.window.close();});
  function Picker({project, boot}: {project: Project; boot: string}) {
    const capture = useSeriesCapture(project, 'V4.6', boot);
    return <><SeriesPicker capture={capture} onChange={() => {}}/>
      <button disabled={!!capture.message}>{capture.action}</button></>;
  }
  const project = stationStarter('us', 'V4.6', 'micropython');
  prepareStationWork(project, 'V4.6');
  const boot = JSON.parse(project.files[trialFile(0)]).station.boot;
  const newBoot = 'fcde01234567890a';
  const partial = structuredClone(project);
  delete partial.files[trialFile(1)];
  const render = (p: Project, b: string) => React.act(() => root.render(<Picker project={p} boot={b}/>));
  await render(partial, boot);
  const select = document.querySelector('select')!, button = document.querySelector('button')!;
  const choose = (index: number) => React.act(() => {
    select.value = String(index);
    select.dispatchEvent(new dom.window.Event('change', {bubbles:true}));
  });
  assert.equal(select.value, '0');
  assert.equal(button.textContent, 'Dopuni inačicu A');
  await choose(1);
  assert(button.disabled);
  assert.match(document.body.textContent ?? '', /Ovo je pokretanje već spremljeno/);
  await render(partial, newBoot);
  assert.equal(select.value, '1');
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, 'Spremi inačicu B');
  await render(project, newBoot);
  assert.equal(select.value, '-1');
  assert(button.disabled);
  await choose(2);
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, 'Zamijeni inačicu C');
  assert.match(document.body.textContent ?? '', /Zamjenom ćeš/);
});
