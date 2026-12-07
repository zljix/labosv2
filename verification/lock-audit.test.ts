import assert from 'node:assert/strict';
import test from 'node:test';
import {strFromU8, unzipSync} from 'fflate';
import {auditMetrics, auditRows, lockAuditCsv, newLockAudit, readLockAudit, recheckRoot} from '../src/grade4/lockAudit';
import {fresh, importDraft, jsonDraft} from '../src/grade4/drafts';
import {report} from '../src/grade4/report';
import {pathUnit} from '../src/grade4/catalog';

test('U6.2 repeats six independent initially locked trials, separates rights, identity and user response', () => {
  const d = {...newLockAudit(), A: 6, B: 6, rechecked: true};
  const a = auditRows(d, 'A'), b = auditRows(d, 'B');
  assert.deepEqual(a.map(r => [r.probe.id, r.probe.time, r.probe]), b.map(r => [r.probe.id, r.probe.time, r.probe]));
  assert.deepEqual(a.map(r => r.unlocked), [false, true, false, true, true, false]);
  assert.deepEqual(b.map(r => r.allowed), [true, false, true, true, false, false]);
  assert.deepEqual(b.map(r => r.unlocked), [false, false, false, true, false, false]);
  assert.equal(b[1].permission, 'odbijena za ulogu');
  assert.equal(b[4].identity, 'pogrešno ime usluge');
  assert.equal(b[4].permission, 'nije razmatrana');
  assert.equal(b[5].identity, 'nepoznat korijen povjerenja');
  assert.equal(b[5].permission, 'nije razmatrana');
  for (const r of b.filter(x => !x.allowed)) assert.equal(r.response,'zahtjev odbijen');
  assert.deepEqual(auditMetrics(a), {wrongUnlock:2, allowedSuccess:3, expectedAllowed:3, wrongDisclosure:1});
  assert.deepEqual(auditMetrics(b), {wrongUnlock:0, allowedSuccess:3, expectedAllowed:3, wrongDisclosure:0});
  assert.equal(recheckRoot().disclosed, true);
  assert.equal(recheckRoot().unlocked, false);
  assert.equal(lockAuditCsv(d).trim().split('\r\n').length, 14);
});

test('U6.2 stores partial work, validates import and reproduces the student evidence in Word', () => {
  const d = fresh('us2', 'U6.2'), old = importDraft(jsonDraft(d), d.path, d.unit);
  assert.equal(old.lockAudit, undefined);
  const partial = Object.assign(newLockAudit(), {A: 2});
  partial.predictions[0] = 'Dopusti';
  partial.predictions[1] = 'Odbij';
  d.lockAudit = partial;
  const restored = importDraft(jsonDraft(d), d.path, d.unit);
  assert.deepEqual(restored.lockAudit, partial);
  assert.equal(lockAuditCsv(partial).trim().split('\r\n').length, 3);
  assert.throws(() => readLockAudit({...partial, B: 99}));
  assert.throws(() => readLockAudit({...partial, B: 1}));
  assert.throws(() => readLockAudit({...partial, A: 3}));
  assert.throws(() => readLockAudit({...partial, rechecked: true}));
  const full = {...partial, A: 6, B: 6, rechecked: true, marked: 'T2', explanation:'Usporedba učenika T2–T5'};
  full.predictions = ['Dopusti','Odbij','Dopusti','Dopusti','Odbij','Odbij'];
  d.lockAudit = full;
  assert.deepEqual(importDraft(jsonDraft(d), d.path, d.unit).lockAudit, full);
  const xml = strFromU8(unzipSync(report(d,pathUnit(d.path, d.unit)!))['word/document.xml']);
  for (const value of ['T1–T6','Dnevnik A · 6/6','Dnevnik B · 6/6','Usporedba učenika T2–T5','poznat korijen umjesto nepoznatoga','Nedopuštena očitanja · 1','Nedopuštena očitanja · 0']) assert.ok(xml.includes(value),value);
});
