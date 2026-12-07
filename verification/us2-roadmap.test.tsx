import React from 'react';
import { strict as assert } from 'node:assert';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { renderToStaticMarkup } from 'react-dom/server';
import { Us2Roadmap } from '../src/putanje/Us2Roadmap';
import { fourthUrl, fourthYear, simulatorYear } from '../src/putanje/plan';
import { plannedTerms, workshops } from '../src/putanje/us2Plan';

test('US 2 supplements occupy their 36 distinct annual slots and preserve all six main assignments', () => {
  const historical = fourthYear('us2').filter(lesson => lesson.kind === 'postaja');
  assert.deepEqual(plannedTerms.map(term => term.slot), historical.map(lesson => lesson.us2));
  assert.equal(new Set(plannedTerms.map(term => term.id)).size, 36);
  assert.equal(plannedTerms.filter(term => term.id.startsWith('Z')).length, 13);
  assert.deepEqual(workshops.map(unit => unit.anchor), ['U3.2', 'PLC10', 'Z3.5', 'Z6.4', 'U6.2', 'U9.3']);
  assert.ok(plannedTerms.every(term => term.outcomes.length > 0));
});

test('each roadmap link opens an actual US 2 lesson and a missing planned lesson remains text', () => {
  const available = simulatorYear('us2').filter(lesson => lesson.id !== 'Z3.5');
  const links = new Set(available.map(lesson => fourthUrl('us2', lesson)));
  const doc = new JSDOM(renderToStaticMarkup(<Us2Roadmap available={available}/>)).window.document;
  assert.ok(doc.body.textContent?.includes(available.length + ' od 78'));
  assert.ok(doc.body.textContent?.includes('Z3.5 · Koji krug rasvjete treba uključiti? (u planu)'));
  assert.ok(doc.body.textContent?.includes('Z3.5 · Koji krug rasvjete treba uključiti?'));
  const allLinks = [...doc.querySelectorAll('a')];
  assert.ok(allLinks.length > 0);
  for (const link of allLinks) assert.ok(links.has(link.getAttribute('href')!));
  const terms = [...doc.querySelectorAll('.us2-plan-terms li')];
  assert.equal(terms.length, 36);
  for (const term of plannedTerms) {
    const row = terms.find(item => item.getAttribute('value') === String(term.slot));
    assert.ok(row);
    assert.ok(row.textContent?.includes(term.id));
    assert.equal(Boolean(row.querySelector('a')), available.some(lesson => lesson.id === term.id));
  }
});
