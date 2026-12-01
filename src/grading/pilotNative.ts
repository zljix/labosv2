import { assessCollection, collectionProfile, type Trial, type CheckResult } from './collections';
import { correct, forTrack, nativeId, nativeProfile, parent, readSheet } from '../dvosati/native';
import { libraryFile, libraryMode } from '../lessons/studentLibrary';
import { savedTrial, trialFile } from './snapshot';
import type { Project } from '../project/model';
type Run = (t: Trial) => Promise<CheckResult>;
function instrument(p: Project, fault: boolean) {
  const file = libraryFile(p),
    py = p.language === 'micropython',
    src = p.files[file],
    test = p.files['dvosat-test.txt'];
  if (!test?.trim() || !src) return;
  const patched = py
    ? src +
      `
_original = corrected_temperature
def corrected_temperature(raw, offset):
    print("ULAZ", raw)
    ${fault ? 'if raw == 125: return (False, None)' : ''}
    return _original(raw, offset)
`
    : '#include <Arduino.h>\n' +
      src.replace(/bool\s+correctedTemperature\s*\(/, 'bool pilotOriginal(') +
      `
bool correctedTemperature(float raw, float offset, float& out){
  Serial.print("ULAZ "); Serial.println(raw);
  ${fault ? 'if(raw==125)return false;' : ''}
  return pilotOriginal(raw,offset,out);
}`;
  return {
    ...p,
    files: {
      ...p.files,
      [file]: patched,
      [p.entryFile]: py ? test + '\nfrom time import sleep_ms\nwhile True: sleep_ms(100)\n' : test,
    },
  };
}
async function libraryDelta(key: string, p: Project, run: Run) {
  const flags: Record<string, boolean> = {};
  const before = {
    ...p,
    files: {
      ...p.files,
      [trialFile(0)]: p.files['dvosat-prije-a.json'],
      [trialFile(1)]: p.files['dvosat-prije-b.json'],
    },
  };
  const snapshots = (doc: Project) =>
    [0, 1].map((i) => {
      try {
        return savedTrial(doc, i)?.project;
      } catch {
        return undefined;
      }
    });
  const a = snapshots(before),
    b = snapshots(p),
    file = libraryFile(p);
  function pair(v: (Project | undefined)[]) {
    return (
      v[0] &&
      v[1] &&
      v[0].files[file] === v[1].files[file] &&
      v[0].files['VentModelUcenik.h'] === v[1].files['VentModelUcenik.h'] &&
      libraryMode(v[0]) === 'A' &&
      libraryMode(v[1]) === 'B'
    );
  }
  if (!pair(a)) return flags;
  async function check(doc: Project, i: number, pulse: number) {
    return (
      await run({
        key,
        index: i,
        version: 3,
        project: doc,
        studentRun: i === 0 ? 'A' : 'B',
        pilotPulse: pulse,
        label: '',
        inputs: {},
      })
    ).passed;
  }
  flags.prije = (await check(a[0]!, 0, 1700)) && (await check(a[1]!, 1, 1700));
  if (
    !flags.prije ||
    !pair(b) ||
    b[0]!.files[file] !== p.files[file] ||
    b[0]!.files[file] === a[0]!.files[file]
  )
    return flags;
  for (const i of [0, 1]) {
    const old = a[i]!,
      cur = b[i]!;
    // Changing the client or its wire connections would confound the library comparison.
    const comparable =
      JSON.stringify(old.circuit) === JSON.stringify(cur.circuit) &&
      [...new Set([...Object.keys(old.files), ...Object.keys(cur.files)])].every(
        (k) => k === file || old.files[k] === cur.files[k],
      );
    flags[i ? 'promjena-b' : 'promjena-a'] = comparable && (await check(cur, i, 1720));
  }
  return flags;
}
export async function assessNative(pilotKey: string, p: Project, run: Run, seed: number, version: number) {
  const [track] = pilotKey.split('/'),
    id = nativeId(p);
  if (
    !id ||
    !forTrack(track).includes(id) ||
    pilotKey !== track + '/' + id ||
    JSON.parse(p.files['zbirka.json']).track !== track
  )
    return { status: 'program_error', points: 0, message: 'Predaja pripada drugom dvosatu.' };
  const key = track + '/' + parent[id],
    profile = nativeProfile(track, id, collectionProfile(key, version));
  const flags: Record<string, boolean> = { primjena: correct(id, readSheet(p)) };
  if (id === 'C4-07') Object.assign(flags, await libraryDelta(key, p, run));
  else {
    const report = await assessCollection(key, p, run, version, seed);
    for (const row of report.criteria) flags[row.id] = row.passed;
    if (id === 'C4-03') flags.izracun = /^123([.,]0+)?$/.test(p.files['dvosat-granica.txt']?.trim() ?? '');
    if (id === 'C4-04')
      for (const [field, fault] of [
        ['test-valjan', false],
        ['test-kvar', true],
      ] as const) {
        const project = instrument(p, fault);
        flags[field] =
          !!project &&
          (
            await run({
              key,
              index: 0,
              version,
              project,
              label: '',
              inputs: {},
              pilotTest: fault ? 'fault' : 'healthy',
            })
          ).passed;
      }
  }
  const criteria = profile.criteria.map((c) => ({
    ...c,
    passed: !!flags[c.id],
    points: flags[c.id] ? c.maxPoints : 0,
    explanation: flags[c.id] ? 'Potvrđeno provjerom predanog rada.' : c.description,
  }));
  return { status: 'evaluated', points: criteria.reduce((n, r) => n + r.points, 0), maxPoints: 10, criteria };
}
