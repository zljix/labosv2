import type { Project } from '../project/model';
import type { Trial, CheckResult } from '../grading/collections';
import { savedTrial, trialFile, responseFile } from '../grading/snapshot';
import { readStationRecipe, type Sample, type StationId, type StationView } from './stationLab';

export const thresholdSteps = {
  B: 'U datoteci ucenik promijeni samo PRAG_OTVARANJA_C s 27 na 28. Ponovno pokreni pločicu. Na izvoru DS18B20 ispitaj 26 → 27 → 26 → 28 °C. Svaki put pričekaj novi uzorak u AUTO. Spremi B.',
  C: 'Vrati prag na 27, ponovo pokreni, provjeri 26 → 27 °C i označi novi uzorak. Pošalji AUTO, pričekaj potvrdu i spremi C.',
};

export const stationDetails = {
  'V4.4': {
    title: 'Naredbe i mjerenje tijekom odgođenog odgovora',
    steps: [
      'U datoteci ucenik dopuni provjeru naredbe. Dopusti točno OPEN, CLOSE i AUTO. Pokreni pločicu pri 29 °C, pričekaj ONLINE i označi isti uzorak. Šalji pojedinačno OPEN, CLOSE, AUTO pa FLY. Nakon svake naredbe pomakni sat do potvrde i novog uzorka. Usporedi cmd_id, cilj i LED21.',
      'Postavi odgodu na 3 s. U Prometu pronađi početak, novo završeno mjerenje i odgovor na satu iste pločice. U izvedbi Arduino pričekaj sljedeću probu koja se šalje svakih 15 s. Vrati odgodu na 0 s. Pošalji novi CLOSE i pričekaj MANUAL/CLOSED. Pauziraj nadzor dulje od 6 s, zatim obnovi nadzor i provjeri slijed OFFLINE/AUTO → ONLINE/AUTO. Spremi pokus.',
    ],
    criteria: [
      'Označen je valjani DS18B20 uzorak na pločici i stranici.',
      'OPEN ima prihvaćen odgovor i LED21 svijetli.',
      'CLOSE ima prihvaćen odgovor i LED21 se ugasio.',
      'AUTO vraća upravljanje prema temperaturi.',
      'FLY dobiva BAD_ACTION s istim cmd_id, uz očuvan način i cilj.',
      'Između slanja i odgovora s odgodom 3 s dovršen je novi neovisni DS18B20 uzorak.',
      'Nakon ručnog CLOSE tijekom pauze nastavljaju se mjerenja i nastupa OFFLINE/AUTO/OPEN.',
      'Nadzor je obnovljen u ONLINE/AUTO bez ponavljanja stare naredbe, a odgoda vraćena na 0 s.',
    ],
    question: 'Koji dokaz pokazuje da odgođeni mrežni odgovor nije zaustavio lokalno mjerenje?',
    answers: [
      'Tri vremena iste pločice pokazuju slanje, novi završeni uzorak i zatim odgovor.',
      'Na stranici su prikazana tri retka primljena istodobno.',
      'LED21 je nakon povratka veze ugašen.',
    ],
    answer: '1',
  },
  'V4.5': {
    title: 'Cilj, alarm i pogreška mjerenja',
    steps: [
      'U datoteci ucenik dopuni funkciju alarma. Na 30 °C uključi alarm, na 28 °C isključi ga, a između pragova zadrži prethodno stanje. Pokreni pločicu, odaberi SIM i prati 26 → 27 → 30 → pogreška → 29 → 28 °C. Svako stanje traje 8 s. Na 30 °C pošalji CLOSE pa AUTO i provjeri obje potvrde dok alarm ostaje uključen.',
      'Kod pogreške prati UNKNOWN i treptanje LED47. Nakon pogreške na 29 °C provjeri zapamćeni ON, a na 28 °C OFF. Vrati izvor DS18B20 i označi dva uzastopna valjana mjerenja. Pošalji OPEN pa AUTO i pričekaj potvrdu i novi uzorak nakon svake naredbe. Spremi pokus.',
    ],
    criteria: [
      'U nizu SIM opaženi su 26 °C/CLOSED/OFF i 27 °C/OPEN/OFF na izlazima.',
      'Na 30 °C alarm i LED47 se uključuju.',
      'Na 30 °C prihvaćeni CLOSE zatvara cilj uz uključen alarm.',
      'Sljedeći AUTO ponovno otvara cilj uz isti aktivni alarm.',
      'Pogreška nakon ON daje UNKNOWN i treptanje LED47 uz sačuvanu memoriju.',
      'Na 29 °C ponovno je ON, zatim na 28 °C OFF.',
      'Nakon niza označene su dvije uzastopne pretvorbe simuliranog spojenog DS18B20.',
      'Na izvoru DS18B20 potvrđeni su OPEN pa AUTO uz pripadne izlaze.',
    ],
    question: 'Zašto se nakon pogreške pri 29 °C vrati uključen alarm?',
    answers: [
      'Svaka valjana temperatura automatski uključuje alarm.',
      'Prethodno je dosegnuto 30 °C, a prag isključenja od 28 °C još nije dosegnut.',
      'Naredba AUTO uvijek uključuje alarm.',
    ],
    answer: '2',
  },
  'V4.6': {
    title: 'Završna demonstracija i promjena praga otvaranja',
    steps: [
      'A · S pragom 27 °C označi novi DS18B20 uzorak te pošalji OPEN i AUTO. Uključi SIM i prati OFF, ON i UNKNOWN. Vrati DS18B20. Za provjeru iz CLOSED zadaj 26 pa 27 °C i pričekaj po jedno novo mjerenje. Spremi A.',
      'B · ' + thresholdSteps.B + ' C · ' + thresholdSteps.C,
    ],
    criteria: [
      'A · Označen je uzorak DS18B20 i potvrđeni su OPEN pa AUTO.',
      'A · SIM pokazuje OFF i ON uz odgovarajući LED47.',
      'A · Nevaljani uzorak nakon ON daje UNKNOWN i treptanje LED47.',
      'A · Početna inačica iz CLOSED na 27 °C otvara cilj.',
      'B · Nakon jedine izmjene praga, iz CLOSED na 27 °C cilj ostaje zatvoren.',
      'B · Nakon ponovnog zatvaranja na 26 °C, na 28 °C cilj se otvara.',
      'C · U obnovljenoj inačici cilj se iz CLOSED opet otvara na 27 °C.',
      'C · Završni uzorak DS18B20 je označen i završetak potvrđen u AUTO.',
    ],
    question: 'Zašto prije zasebnih proba na 27 i 28 °C vraćamo temperaturu na 26 °C?',
    answers: [
      'Time ponovno pokrećemo broker.',
      'Time se mijenja i prag alarma.',
      'Tako oba pokusa počinju sa zatvorenim ciljem i možemo usporediti učinak praga otvaranja.',
    ],
    answer: '3',
  },
};
export function stationCriteria(id: StationId) {
  const d = stationDetails[id];
  return [
    ...d.criteria.map((description, i) => ({ id: 'postaja.' + (i + 1), description, maxPoints: 1 })),
    { id: 'tumacenje', description: d.question, maxPoints: 2 },
  ];
}
const good = (s: Sample) => s.paired && s.pins && s.t !== null;
const alarm = (s: Sample, on: boolean) =>
  good(s) && s.redWired && s.memory === on && s.red === on && s.alarm === (on ? 'ON' : 'OFF');
const goal = (s: Sample, t: number, open: boolean) =>
  good(s) && s.mode === 'AUTO' && s.t === t && s.open === open;
export function delayProof(v: StationView) {
  for (const d of v.delays) {
    if (d.ms !== 3000 || d.end === undefined || d.end - d.start < 3000) continue;
    const sample = v.samples.find(
      (o) => o.verified && !o.sim && o.t !== null && o.seq > d.seq && o.ms > d.start && o.ms < d.end!,
    );
    if (sample) return { d, sample };
  }
}
export function stationConditions(v: StationView, index: number) {
  const rows = v.samples;
  const marked = rows.filter((o) => !o.sim && good(o) && v.marks.includes(o.seq));
  const tickets = v.tickets.flatMap((t) => {
    const row =
      t.physical?.seq === t.observed && t.physical ? t.physical : rows.find((o) => o.seq === t.observed);
    return row && good(row) ? [{ ...t, row }] : [];
  });
  const accept = (action: string, sim = false) =>
    tickets.filter(
      (t) =>
        t.effect === action &&
        t.reason === 'ACCEPTED' &&
        t.row.sim === sim &&
        t.mode === (action === 'AUTO' ? 'AUTO' : 'MANUAL') &&
        (action === 'AUTO' ? true : t.open === (action === 'OPEN')),
    );
  const sequence = (sim: boolean) =>
    accept('OPEN', sim).some((t) => accept('AUTO', sim).some((a) => a.issued > t.issued));
  const id = v.recipe.exercise;
  if (id === 'V4.4') {
    const cut = v.pauses.find((p) => {
      const before = rows.find((s) => s.seq === p.previous),
        end = p.end ?? Infinity;
      return (
        before &&
        good(before) &&
        before.t === 29 &&
        before.online &&
        before.mode === 'MANUAL' &&
        !before.open &&
        accept('CLOSE').some((t) => t.issued < p.start) &&
        rows.some((s) => good(s) && !s.sim && s.ms > p.start && s.ms < end && s.mode === 'MANUAL') &&
        rows.some((s) => !s.sim && !s.online && goal(s, 29, true) && s.ms > p.start + 6000 && s.ms <= end)
      );
    });
    const recovery = cut?.end === undefined ? undefined : rows.find((s) => s.ms > cut.end! && s.online);
    return [
      !!marked.length,
      !!accept('OPEN').length,
      !!accept('CLOSE').length,
      accept('AUTO').some((t) => goal(t.row, 29, true)),
      tickets.some((t) => {
        const p = rows.find((s) => s.seq === t.prior);
        return (
          t.effect === 'FLY' &&
          t.reason === 'BAD_ACTION' &&
          !!p &&
          good(p) &&
          p.mode === t.mode &&
          p.open === t.open
        );
      }),
      !!delayProof(v),
      !!cut,
      !!recovery &&
        v.delay === 0 &&
        goal(recovery, 29, true) &&
        !v.tickets.some((t) => t.sent !== undefined && t.sent >= cut!.start && t.sent <= recovery.ms),
    ];
  }
  const sim = rows.filter((s) => s.sim),
    on = sim.find((s) => s.t === 30 && alarm(s, true));
  const unknown = sim.find(
    (s) =>
      on &&
      s.ms > on.ms &&
      s.paired &&
      s.t === null &&
      s.alarm === 'UNKNOWN' &&
      s.memory &&
      s.redWired &&
      s.blink,
  );
  const off = sim.find((s) => s.t === 26 && alarm(s, false));
  if (id === 'V4.5') {
    const close = accept('CLOSE', true).find((t) => t.row.t === 30 && alarm(t.row, true));
    const r = sim.find((s) => unknown && s.ms > unknown.ms && s.t === 29 && alarm(s, true));
    const end = sim.find((s) => r && s.ms > r.ms && s.t === 28 && alarm(s, false));
    return [
      !!off && goal(off, 26, false) && sim.some((s) => s.ms > off.ms && goal(s, 27, true) && alarm(s, false)),
      !!on,
      !!close,
      !!close &&
        accept('AUTO', true).some(
          (t) => t.issued > close.issued && t.row.t === 30 && goal(t.row, 30, true) && alarm(t.row, true),
        ),
      !!unknown,
      !!end,
      !!end && marked.some((s) => s.ms > end.ms && marked.some((o) => o.seq === s.seq + 1)),
      !!end &&
        accept('OPEN').some((t) => t.issued > end.ms && accept('AUTO').some((a) => a.issued > t.issued)),
    ];
  }
  function afterClosed(temp: number, open: boolean, after = -1) {
    let closed = false;
    for (const s of rows.filter((o) => o.ms > after)) {
      if (s.sim || !good(s) || s.mode !== 'AUTO') {
        closed = false;
        continue;
      }
      if (s.t === 26 && !s.open) {
        closed = true;
        continue;
      }
      if (closed && goal(s, temp, open)) return s;
      closed = false;
    }
  }
  if (index === 0)
    return [
      !!marked.length && sequence(false),
      !!on && !!off && off.ms < on.ms,
      !!unknown,
      !!afterClosed(27, true),
    ];
  if (index === 1) {
    const low = afterClosed(27, false);
    return [!!low, !!low && !!afterClosed(28, true, low.ms)];
  }
  const reset = afterClosed(27, true);
  return [
    !!reset,
    !!reset &&
      marked.some((s) => s.ms >= reset.ms) &&
      accept('AUTO').some((t) => t.issued >= reset.ms) &&
      !!rows.at(-1)?.online &&
      rows.at(-1)?.mode === 'AUTO' &&
      !rows.at(-1)?.sim,
  ];
}
function sourceSignature(p: Project) {
  const name = p.language === 'micropython' ? 'ucenik.py' : 'ucenik.h',
    source = p.files[name] ?? '';
  const re =
    /^([ \t]*(?:(?:constexpr|const)[ \t]+float[ \t]+)?PRAG_OTVARANJA_C[ \t]*=[ \t]*)(\d+(?:\.\d+)?)(?:f?[ \t]*;?[ \t]*)(?:(?:\/\/|#)[^\n]*)?$/gm;
  const found = [...source.matchAll(re)];
  if (found.length !== 1) return;
  return {
    threshold: Number(found[0][2]),
    code: JSON.stringify(
      Object.entries({ ...p.files, [name]: source.replace(re, '$1<prag>') }).sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    ),
  };
}
export async function stationChecks(
  key: string,
  p: Project,
  run: (t: Trial) => Promise<CheckResult>,
  version: number,
) {
  const id = key.split('/')[1] as StationId,
    final = id === 'V4.6',
    flags: boolean[] = [];
  let baseline: ReturnType<typeof sourceSignature>;
  const boots = new Set<string>();
  for (let index = 0; index < (final ? 3 : 1); index++) {
    const length = final ? [4, 2, 2][index] : 8;
    let confirmed: boolean[] = [];
    let saved: ReturnType<typeof savedTrial>, recipe;
    try {
      saved = savedTrial(p, index);
      recipe = readStationRecipe(JSON.parse(p.files[trialFile(index)]).station, p);
    } catch {
      /* Each missing run affects its own criteria. */
    }
    if (saved && recipe && !boots.has(recipe.boot)) {
      boots.add(recipe.boot);
      const sign = sourceSignature(saved.project);
      if (!index) baseline = sign;
      if (
        !final ||
        (sign &&
          baseline &&
          sign.code === baseline.code &&
          baseline.threshold === 27 &&
          sign.threshold === (index === 1 ? 28 : 27))
      ) {
        const r = await run({ key, index, ...saved, station: recipe, label: '', version });
        confirmed = r.conditions ?? [];
      }
    }
    for (let n = 0; n < length; n++) flags.push(confirmed[n] === true);
  }
  flags.push(p.files[responseFile] === stationDetails[id].answer);
  return stationCriteria(id).map((c, i) => ({
    ...c,
    passed: flags[i],
    points: flags[i] ? c.maxPoints : 0,
    explanation: flags[i]
      ? i === 8
        ? 'Točno tumačenje.'
        : 'Potvrđeno pri ponovnom izvođenju spremljenog programa.'
      : i === 8
        ? 'Odaberi objašnjenje prema mjerenju.'
        : 'U spremljenom programu i pokusu nedostaje dokaz za ovaj uvjet.',
  }));
}
export function stationExcerpt(v: StationView) {
  const name = v.recipe.profile === 'mp-tcp-4' ? 'MicroPython · TCP 8765' : 'Arduino · MQTT 1883';
  const rows = [
    v.recipe.exercise + ' · ' + name + ' · preglednik 8084',
    'Simulacija · uređaj u07 · pokretanje ' + v.recipe.boot + ' · vremena na satu pločice (ms).',
  ];
  const seqs = new Set<number>([...v.marks, ...v.tickets.flatMap((t) => (t.observed ? [t.observed] : []))]);
  for (const [i, s] of v.samples.entries()) {
    const prev = v.samples[i - 1];
    if (
      !prev ||
      prev.t !== s.t ||
      prev.alarm !== s.alarm ||
      prev.mode !== s.mode ||
      prev.open !== s.open ||
      prev.online !== s.online ||
      prev.sim !== s.sim
    )
      seqs.add(s.seq);
  }
  for (const o of v.samples.filter((o) => seqs.has(o.seq)))
    rows.push(
      '#' +
        o.seq +
        ' · ' +
        o.ms +
        ' ms · ' +
        (o.sim ? 'SIM' : 'DS18B20') +
        ' · ' +
        (o.t === null ? 'pogreška' : o.t + ' °C') +
        ' · ' +
        (o.online ? 'ONLINE' : 'OFFLINE') +
        ' · ' +
        o.mode +
        '/' +
        (o.open ? 'OPEN' : 'CLOSED') +
        ' · LED21 ' +
        Number(o.led) +
        ' · alarm ' +
        o.alarm +
        ' · LED47 ' +
        (o.blink ? 'treperi' : Number(o.red)) +
        ' · ' +
        (o.paired ? 'upareno' : 'lokalno'),
    );
  for (const t of v.tickets)
    rows.push(
      'cmd_id ' +
        t.id +
        ' · ' +
        t.effect +
        ' · ' +
        (t.reason ?? 'čeka potvrdu') +
        ' · ' +
        (t.mode ?? '—') +
        ' · ' +
        (t.observed ? 'uzorak #' + t.observed : 'čeka mjerenje') +
        (t.applied
          ? ' · obrada ' + t.applied.at + ' ms · cilj ' + (t.applied.open ? 'OPEN' : 'CLOSED')
          : '') +
        (t.ack !== undefined ? ' · primitak potvrde ' + t.ack + ' ms' : '') +
        (t.physical ? ' · LED21 ' + Number(t.physical.led) + ' · LED47 ' + Number(t.physical.red) : ''),
    );
  const d = delayProof(v);
  if (d)
    rows.push(
      'Odgoda 3 s · ' +
        (v.recipe.profile === 'mp-tcp-4' ? 'TCP sequence ' : 'MQTT probe_id ') +
        d.d.id +
        ' · slanje ' +
        d.d.start +
        ' < mjerenje #' +
        d.sample.seq +
        ' u ' +
        d.sample.ms +
        ' < odgovor ' +
        d.d.end +
        ' ms.',
    );
  for (const p of v.pauses)
    rows.push('Pauza nadzora od ' + p.start + ' do ' + (p.end ?? 'kraja pokusa') + ' ms.');
  return rows.join('\n');
}
