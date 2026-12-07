export type Probe = {
  id: string;
  time: number;
  role: 'Promatrač' | 'Operater';
  action: 'Očitaj' | 'Otključaj';
  nameMatches: boolean;
  knownRoot: boolean;
};

export const lockProbes: Probe[] = [
  { id: 'T1', time: 0, role: 'Promatrač', action: 'Očitaj', nameMatches: true, knownRoot: true },
  { id: 'T2', time: 10, role: 'Promatrač', action: 'Otključaj', nameMatches: true, knownRoot: true },
  { id: 'T3', time: 20, role: 'Operater', action: 'Očitaj', nameMatches: true, knownRoot: true },
  { id: 'T4', time: 30, role: 'Operater', action: 'Otključaj', nameMatches: true, knownRoot: true },
  { id: 'T5', time: 40, role: 'Operater', action: 'Otključaj', nameMatches: false, knownRoot: true },
  { id: 'T6', time: 50, role: 'Promatrač', action: 'Očitaj', nameMatches: true, knownRoot: false },
];

export type AuditMode = 'A' | 'B';
type Decision = '' | 'Dopusti' | 'Odbij';
export type LockAuditWork = {
  revision: 1;
  predictions: Decision[];
  A: number;
  B: number;
  rechecked: boolean;
  marked: string;
  explanation: string;
};

export function newLockAudit(): LockAuditWork {
  return { revision: 1, predictions: lockProbes.map(() => ''), A: 0, B: 0, rechecked: false, marked: '', explanation: '' };
}

export function readLockAudit(value: unknown): LockAuditWork {
  const d = value as LockAuditWork | null;
  if (!d || d.revision !== 1 || !Array.isArray(d.predictions) || d.predictions.length !== lockProbes.length ||
      !d.predictions.every(p => ['', 'Dopusti', 'Odbij'].includes(p)) ||
      ![d.A, d.B].every(n => Number.isInteger(n) && n >= 0 && n <= lockProbes.length) ||
      d.predictions.slice(0, d.A).some(p => !p) || (d.B > 0 && d.A !== lockProbes.length) ||
      typeof d.rechecked !== 'boolean' || (d.rechecked && d.B !== lockProbes.length) ||
      (d.marked !== '' && !lockProbes.some(p => p.id === d.marked)) ||
      typeof d.explanation !== 'string' || d.explanation.length > 2000) {
    throw Error('Neispravan zapis sigurnosne radionice U6.2.');
  }
  return {revision: 1, predictions: [...d.predictions], A: d.A, B: d.B,
    rechecked: d.rechecked, marked: d.marked, explanation: d.explanation};
}

// Each row starts with a locked model. The six time labels identify requests, not a series of state transitions.
export function auditRequest(probe: Probe, mode: AuditMode) {
  const identity = mode === 'A' ? 'bez provjere' : !probe.nameMatches ? 'pogrešno ime usluge'
    : !probe.knownRoot ? 'nepoznat korijen povjerenja' : 'potvrđen';
  let permission = 'bez provjere';
  let allowed = true;
  if (mode === 'B') {
    if (identity !== 'potvrđen') {
      allowed = false;
      permission = 'nije razmatrana';
    } else {
      allowed = probe.role === 'Operater' || probe.action === 'Očitaj';
      permission = allowed ? 'dopuštena' : 'odbijena za ulogu';
    }
  }
  const disclosed = allowed && probe.action === 'Očitaj';
  const unlocked = allowed && probe.action === 'Otključaj';
  const response = !allowed ? 'zahtjev odbijen' : disclosed ? 'stanje: zaključano' : 'otključavanje potvrđeno';
  return { probe, mode, identity, permission, allowed, disclosed, unlocked, response };
}

export function auditRows(work: LockAuditWork, mode: AuditMode) {
  return lockProbes.slice(0, work[mode]).map(probe => auditRequest(probe, mode));
}

export function recheckRoot() {
  const prior = lockProbes[5];
  return auditRequest({...prior, knownRoot: true}, 'B');
}

export function auditMetrics(rows: ReturnType<typeof auditRows>) {
  let wrongUnlock = 0, allowedSuccess = 0, expectedAllowed = 0, wrongDisclosure = 0;
  for (const row of rows) {
    const expected = auditRequest(row.probe, 'B').allowed;
    if (expected) {
      expectedAllowed++;
      if (row.allowed) allowedSuccess++;
    } else {
      if (row.unlocked) wrongUnlock++;
      if (row.disclosed) wrongDisclosure++;
    }
  }
  return {wrongUnlock, allowedSuccess, expectedAllowed, wrongDisclosure};
}

export const auditHeadings = ['Proba', 'Identitet usluge', 'Ovlast', 'Odluka', 'Odgovor korisniku', 'Izlaz modela'];
export function auditCells(row: ReturnType<typeof auditRequest>) {
  return [row.probe.id, row.identity, row.permission, row.allowed ? 'dopušteno' : 'odbijeno',
    row.response, row.unlocked ? 'otključano' : 'zaključano'];
}
export function lockAuditCsv(work: LockAuditWork) {
  const rows = [...auditRows(work, 'A'), ...auditRows(work, 'B'), ...(work.rechecked ? [recheckRoot()] : [])];
  const cells = [['Pokus', 'Vrijeme (s)', 'Uloga', 'Radnja', 'Ime odgovara', 'Poznat korijen', 'Početno stanje', ...auditHeadings],
    ...rows.map((r, i) => [work.rechecked && i === rows.length - 1 ? 'N' : r.mode, String(r.probe.time), r.probe.role,
      r.probe.action, r.probe.nameMatches ? 'da' : 'ne', r.probe.knownRoot ? 'da' : 'ne', 'zaključano', ...auditCells(r)])];
  return '\uFEFF' + cells.map(row => row.map(c => '"' + c.replaceAll('"', '""') + '"').join(';')).join('\r\n') + '\r\n';
}
