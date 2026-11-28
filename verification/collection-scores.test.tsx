import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { collectionProfile } from '../src/grading/collections';
import { collectionScores } from '../src/grading/CollectionScores';
import { GradingReport } from '../src/platform/SchoolGrading';
import { SavedNetworkExcerpt } from '../src/network/SavedNetworkExcerpt';
import { trialFile } from '../src/grading/snapshot';
import { courseStarter } from './http-course-fixture';
import registry from '../school/grader/profiles.json';

test('Bodovi mrežnih vježbi odgovaraju spremljenoj inačici i mjestu pokusa u uputama', () => {
  const cases = [
    ['iot/V2.1', 2, ['Usporedba uzoraka', 'Naredbe i potvrde'], [3, 5], [1, 2]],
    ['iot/V2.2', 2, ['Početnih 2000 ms', 'Izmjena na 3000 ms', 'Povratak na 2000 ms', 'Osvježavanje', 'Temperaturni pragovi'],
      [3, 2, 1, 1, 1], [1, 2, 'povratak', 'osvjezavanje', 'temperatura']],
    ['iot/V2.3', 3, ['HTTP', 'MQTT'], [5, 3], [1, 2]],
    ['iot/V2.3', 2, ['HTTP', 'Lokalni MQTT model'], [5, 3], [1, 2]],
    ['iot/V2.S', 2, ['Uzorak i ponovljena naredba', 'Istek i obnova nadzora'], [4, 4], [1, 2]],
    ['us/V2.S', 2, ['Uzorak i ponovljena naredba', 'Istek i obnova nadzora'], [4, 4], [1, 2]],
    ['iot/V2.4', 2, ['Uzorak i naredbe', 'Odbijanje i obnova nadzora'], [4, 4], [1, 2]],
    ['iot/V2.5', 2, ['Pragovi alarma', 'Kvar i oporavak senzora'], [6, 2], [1, 2]],
    ['iot/V2.6', 2, ['Uzorci i naredbe', 'Alarm i obnova nadzora'], [5, 3], [1, 2]],
  ] as const;
  for (const [key, version, titles, maxima, steps] of cases) {
    const profile = collectionProfile(key, version);
    const full = profile.criteria.map(c => ({...c, points: c.maxPoints}));
    const groups = collectionScores(key, full, version);
    assert.deepEqual(groups.map(g => g.title), [...titles, 'Odgovor'], profile.id);
    assert.deepEqual(groups.map(g => g.points), [...maxima, 2], profile.id);

    // The published order places the answer last. The older local MQTT model has one three-point criterion.
    const expected = [...steps, 3].flatMap((step, i) => Array.from(
      {length: version === 2 && key === 'iot/V2.3' && i === 1 ? 1 : i === steps.length ? 1 : maxima[i]},
      () => step));
    assert.equal(expected.length, full.length);
    for (const [index,criterion] of full.entries()) {
      const incomplete = full.map(c => c.id === criterion.id ? {...c,points:0} : c);
      const groups = collectionScores(key, incomplete, version);
      assert.equal(groups.find(g => g.points < g.maxPoints)?.step, expected[index], profile.id + '/' + criterion.id);
      assert.equal(groups.reduce((total,g) => total + g.points,0), 10 - criterion.maxPoints);
    }
    const original = collectionProfile(key, 1);
    assert.deepEqual(collectionScores(key, original.criteria.map(c => ({...c, points:0})), 1).map(g => g.title),
      ['Početni pokus', 'Izmijenjeni pokus', 'Odgovor'], original.id);
  }
});

test('Školski izvještaj V2.3 razlikuje obje objavljene MQTT izvedbe s istih 7/10', () => {
  for (const [version,title] of [[2,'Lokalni MQTT model'],[3,'MQTT']] as const) {
    const profile = collectionProfile('iot/V2.3',version);
    const criteria = profile.criteria.map((c,index) => ({...c, points:index < 5 || c.id === 'tumacenje' ? c.maxPoints : 0}));
    const html = renderToStaticMarkup(<GradingReport grading={{status:'evaluated',points:7,maxPoints:10,
      profileId:profile.id,report:{points:7,criteria}}}/>);
    assert(html.includes('HTTP 5/5 · ' + title + ' 0/3 · Odgovor 2/2'));
  }
});

test('Spremljeni zapis za učenika pripada samo svojem pokusu i prikazuje tekst doslovno', () => {
  const project = courseStarter('V2.2','micropython');
  const file = 'mrezna-serija-0.txt';
  const render = () => renderToStaticMarkup(<SavedNetworkExcerpt project={project} index={0} file={file} label="Početna serija" />);
  project.files[trialFile(1)] = '{}';
  project.files[file] = 'Mjerenje < 28 & LED21';
  assert.equal(render(), '');
  project.files[trialFile(0)] = '{}';
  assert.match(render(), /<pre>Mjerenje &lt; 28 &amp; LED21<\/pre>/);
  project.files[file] = '  ';
  assert.equal(render(), '');
});

test('Svaki objavljeni kriterij zbirke ulazi u zbroj jednoga dijela, i u starim rubrikama', () => {
  const profiles = registry.profiles.filter(p => p.kind === 'collection');
  assert(profiles.some(p => p.id === '26C-us-V4.6@2'));
  for (const profile of profiles) {
    const scores = profile.criteria.map((c, index) => ({...c, points: index % 2 ? c.maxPoints : 0}));
    const version = Number(profile.id.split('@')[1]);
    const summary = collectionScores(profile.taskKey, scores, version);
    assert(summary.length > 0, profile.id);
    for (const field of ['points', 'maxPoints'] as const) {
      assert.equal(summary.reduce((n, s) => n + s[field], 0), scores.reduce((n, s) => n + s[field], 0), profile.id);
    }
    assert.deepEqual(collectionScores(profile.taskKey, scores.reverse(), version), summary, profile.id);
  }
});

test('Koraci V4.4, V4.5 i V4.6 odgovaraju stvarnim uvjetima, uključujući rad iz starije dodjele', () => {
  for (const track of ['iot', 'us']) {
    for (const [id, maxima] of [['V4.4', [5, 3, 2]], ['V4.5', [4, 4, 2]], ['V4.6', [4, 2, 2, 2]]] as const) {
      const key = track + '/' + id;
      for (const version of [1, 2]) {
        const scores = collectionProfile(key, version).criteria.map(c => ({...c, points: 0}));
        const groups = collectionScores(key, scores, version);
        assert.deepEqual(groups.map(s => s.maxPoints), version === 1 ? [3, 5, 2] : maxima);
        assert.deepEqual(groups.map(s => s.points), groups.map(() => 0));
      }
    }
  }
});

test('Učenik i nastavnik vide bodove za istu inačicu te odvojenu nastavničku korekciju', () => {
  const key = 'iot/V4.6', profile = collectionProfile(key, 2);
  const criteria = profile.criteria.map(c => ({
    ...c, points: ['postaja.5','postaja.6'].includes(c.id) ? 0 : c.maxPoints,
  }));
  const groups = collectionScores(key, criteria, 2);
  assert.equal(groups.find(g => g.points < g.maxPoints)?.step, 'B');
  const grading = {status:'evaluated', grade:4, points:8, maxPoints:10, profileId:profile.id, report:{points:8,criteria}};
  const line = 'Inačica A 4/4 · Inačica B 0/2 · Inačica C 2/2 · Odgovor 2/2';
  const report = renderToStaticMarkup(<GradingReport grading={grading}/>);
  assert(report.includes(line) && report.includes('8 / 10 potvrđenih bodova'));
  const corrected = renderToStaticMarkup(<GradingReport grading={{...grading,grade:5,teacherReview:{
    action:'correct',points:9,maxPoints:10,reason:'Dopuna nakon pregleda.',createdAt:'2026-11-28T10:00:00Z',author:{displayName:'Nastavnik'},
  }}}/>);
  assert(corrected.includes(line) && corrected.includes('9 / 10 bodova') && corrected.includes('prije nastavničke korekcije'));
  const pending = renderToStaticMarkup(<GradingReport grading={{status:'technical_error',profileId:profile.id,points:null,report:{points:null}}}/>);
  assert(!pending.includes('Inačica A') && !pending.includes('0 / 10') && !pending.includes('0/0'));
});
