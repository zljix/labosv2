import { courseDetails } from './httpCourse';
import { networkCriterionId } from './unit2Sections';
import { readRecipe } from './httpLab';
import {
  mqttBase,
  readMqttRecipe,
  type MqttId,
  type MqttView,
  type Observation,
  type Ticket,
} from './mqttLab';
import { savedTrial, trialFile, responseFile } from '../grading/snapshot';
import type { Trial, CheckResult } from '../grading/collections';
import type { Project } from '../project/model';

const common = {
  sample:
    'Označen je valjan uzorak s istim uređajem, pokretanjem, brojem, vremenom i temperaturom na pločici i stranici.',
  open: 'Pločica je potvrdila OPEN s istim cmd_id, ručnim ciljem OPEN i uključenim LED21.',
  close: 'Pločica je potvrdila CLOSE s istim cmd_id, ručnim ciljem CLOSED i ugašenim LED21.',
  auto: 'Pločica je potvrdila AUTO i izmjereni izlaz odgovara automatskom cilju.',
  duplicate: 'Ponovljeni cmd_id ima izričit odbijeni ACK, uz očuvani cilj i LED21.',
  recovery: 'Nakon obnove stiže ONLINE u novoj sesiji, u AUTO i bez ponavljanja stare naredbe.',
};
export const mqttDetails = {
  'V2.3': {
    title: 'Usporedba HTTP zahtjeva i MQTT objave',
    steps: [
      'Najprije u HTTP pokusu označi isti uzorak i razmjenu za OPEN. Vrati AUTO, provjeri prikaz u99 i ponovno u07 te spremi HTTP pokus.',
      'Uključi MQTT program i pokreni pločicu. Dvaput pomakni sat, označi isti uzorak, pošalji OPEN i pomakni sat. U Prometu označi par command–ack. Pošalji AUTO, pričekaj potvrdu i spremi MQTT pokus.',
    ],
    criteria: [
      ...courseDetails['V2.3'].criteria.slice(0, 5),
      common.sample,
      'Označen je par MQTT objava command–ack za potvrđeni OPEN s izmjerenim otvorenim ciljem.',
      common.auto,
    ],
    question: courseDetails['V2.3'].question,
    answers: courseDetails['V2.3'].answers,
    answer: '2',
  },
  'V2.S': {
    title: 'Dopuštene i odbijene naredbe',
    steps: [
      'Pri 25,8 °C pričekaj ONLINE, označi uzorak AUTO/CLOSED i pošalji OPEN. Nakon ACK-a odmah ponovi istu naredbu. Usporedi brojeve i razlog odbijanja.',
      'Vrati AUTO. Pošalji odgođenu naredbu, pomakni sat četiri puta i pronađi odbijeni ACK. Pošalji novi OPEN, pričekaj potvrdu pa pauziraj nadzor. Pomakni sat najmanje četiri puta do OFFLINE/AUTO/CLOSED. Obnovi nadzor i pričekaj ONLINE/AUTO.',
    ],
    criteria: [
      common.sample,
      'Označeni početni uzorak pri 25,8 °C pokazuje AUTO/CLOSED uz ugašeni LED21.',
      common.open,
      common.duplicate,
      'Dostava nakon 6,5 s dobila je izričiti odbijeni ACK za istek roka, uz očuvan cilj.',
      common.auto,
      'Nakon potvrđenog ručnog OPEN tijekom pauze dulje od 6 s nova mjerenja pokazuju OFFLINE i AUTO/CLOSED pri 25,8 °C.',
      common.recovery,
    ],
    question: 'Koji zapis pokazuje da je uređaj odbio poslanu naredbu?',
    answers: [
      'Nedostaje redak na stranici.',
      'ACK s istim cmd_id, odbijanjem i razlogom.',
      'Broker je zaprimio objavu na temi command.',
    ],
    answer: '2',
  },
  'V2.4': {
    title: 'Udaljene naredbe i prekid nadzora',
    steps: [
      'Pri 29 °C pričekaj ONLINE, označi uzorak pa pošalji OPEN, CLOSE i AUTO. Nakon svake naredbe pomakni sat, pronađi njezin ACK i provjeri LED21.',
      'Pošalji novi OPEN, odmah nakon ACK-a ponovi istu naredbu i zatim ispitaj nepoznatu radnju. Vrati AUTO pa pošalji novi CLOSE. Tek nakon potvrde pauziraj nadzor, pričekaj više od 6 s i provjeri AUTO/OPEN. Obnovi nadzor i pričekaj ONLINE.',
    ],
    criteria: [
      common.sample,
      common.open,
      common.close,
      common.auto,
      common.duplicate,
      'Nepoznata radnja ima zaseban odbijeni ACK uz očuvan cilj i LED21.',
      'Pri 29 °C potvrđeni MANUAL/CLOSED prelazi u OFFLINE i AUTO/OPEN uz nova mjerenja i uključen LED21.',
      common.recovery,
    ],
    question: 'Zašto pri 29 °C pločica nakon pauze nadzora može sama ponovno otvoriti cilj?',
    answers: [
      'Zato što se ponovio stari OPEN.',
      'Zato što je prestalo mjerenje.',
      'Lokalni AUTO koristi novi valjani uzorak i prag otvaranja.',
    ],
    answer: '3',
  },
  'V2.5': {
    title: 'Pragovi alarma i pogreška mjerenja',
    steps: [
      'U istom pokretanju redom zadaj 28 → 29,9 → 30 → 29 → 28 °C. Na svakom ulazu pomakni sat do novog mjerenja. Označi barem prvi uzorak. Usporedi alarm na stranici s crvenim LED47 na sklopu.',
      'Ponovno zadaj 30 °C i pričekaj ON. Odspoji senzor, pomakni sat i prati UNKNOWN i treptanje. Prije obnove zadaj 29 °C. Obnovi senzor, pričekaj dva nova valjana uzorka i provjeri pamćenje alarma.',
    ],
    criteria: [
      common.sample,
      'U ispitnom nizu pri 28 °C alarm i LED47 su isključeni.',
      'Pri 29,9 °C alarm i LED47 još su isključeni.',
      'Na 30 °C alarm prelazi u ON uz uključen LED47.',
      'Pri spuštanju na 29 °C alarm i LED47 ostaju uključeni.',
      'Na kraju niza pri 28 °C alarm se isključuje i LED47 se gasi.',
      'Nakon novog ON na 30 °C stvarna pogreška simuliranog senzora daje UNKNOWN i vidljivo treptanje LED47.',
      'Nakon pogreške izmjerena su dva nova valjana uzorka pri 29 °C sa zapamćenim ON i uključenim LED47.',
    ],
    question:
      'Što će se dogoditi na 29 °C nakon uključenja alarma na 30 °C, kratke pogreške senzora i oporavka?',
    answers: [
      'Alarm se vraća na ON jer 29 °C još nije doseglo prag isključenja.',
      'Pogreška trajno briše memoriju alarma.',
      'Alarm mora ostati UNKNOWN.',
    ],
    answer: '1',
  },
  'V2.6': {
    title: 'Završni pokus nadzora uređaja',
    steps: [
      'Označi dva različita uzastopna valjana uzorka. Pošalji OPEN, CLOSE i AUTO te za svaku naredbu prati cmd_id, ACK i LED21.',
      'Pri 30 °C potvrdi uključeni alarm i pri 28 °C isključeni. Zadaj 29 °C, pričekaj novi uzorak i pošalji CLOSE. Nakon potvrde pauziraj nadzor. Prati nove uzorke do OFFLINE/AUTO. Obnovi nadzor, pričekaj ONLINE/AUTO i tek tada pošalji novu ručnu naredbu.',
    ],
    criteria: [
      common.sample,
      'Označena su dva uzastopna različita valjana mjerenja istog pokretanja.',
      common.open,
      common.close,
      common.auto,
      'Pri 30 °C opažen je ON i uključen LED47, a zatim na 28 °C OFF i ugašen LED47.',
      'Nakon ručnog CLOSE u pauzi se nastavljaju mjerenja i prijelaz na lokalni AUTO/OPEN pri 29 °C.',
      'Obnova najprije daje ONLINE/AUTO, a zatim pločica potvrđuje novu ručnu naredbu s novim cmd_id.',
    ],
    question: 'Koji slijed pokazuje siguran povratak nakon prekida nadzora?',
    answers: [
      'Stari CLOSE automatski se ponovi pri obnovi.',
      'Pločica ostaje u AUTO do nove potvrđene ručne naredbe.',
      'Sam PUBLISH na state obnavlja ručni način.',
    ],
    answer: '2',
  },
};
export function mqttCriteria(id: MqttId) {
  const d = mqttDetails[id];
  return [
    ...d.criteria.map((description, i) => ({
      id: networkCriterionId(i),
      description,
      maxPoints: 1,
    })),
    { id: 'tumacenje', description: d.question, maxPoints: 2 },
  ];
}
const near = (value: number | null, goal: number) => value !== null && Math.abs(value - goal) <= 0.065;
const goal = (o: Observation, temp: number, open: boolean) =>
  o.paired && o.pins && near(o.t, temp) && o.open === open && o.led === open;
const alarm = (o: Observation, temp: number, on: boolean) =>
  o.paired &&
  o.alarmConnected &&
  near(o.t, temp) &&
  o.alarmMemory === on &&
  o.alarm === (on ? 'ON' : 'OFF') &&
  o.alarmLed === on;
function preserved(t: Ticket) {
  return (
    t.measured &&
    !t.accepted &&
    t.prior?.paired &&
    t.prior.pins &&
    t.prior.open === t.open &&
    t.prior.mode === t.mode
  );
}
export function mqttConditions(v: MqttView) {
  const id = v.recipe.exercise,
    rows = v.observations,
    marks = v.marks.map((seq) => rows.find((o) => o.seq === seq && o.paired)!).filter(Boolean);
  const accepted = (name: string) =>
    v.tickets.filter(
      (t) =>
        t.effect === name &&
        t.accepted &&
        t.measured &&
        t.mode === (name === 'AUTO' ? 'AUTO' : 'MANUAL') &&
        (name === 'AUTO' ? t.reference?.autoCorrect : t.open === (name === 'OPEN')),
    );
  const op = accepted('OPEN'),
    cl = accepted('CLOSE'),
    au = accepted('AUTO');
  const selectedOpen = op.some((t) => t.ackLine && v.selected.includes(t.ackLine));
  if (id === 'V2.3')
    return [!!marks.length, selectedOpen, au.some((t) => op.some((prior) => prior.issued < t.issued))];
  if (id === 'V2.5') {
    let previous = -1;
    const sequence = (
      [
        [28, false],
        [29.9, false],
        [30, true],
        [29, true],
        [28, false],
      ] as const
    ).map(([t, on]) => {
      const found = rows.findIndex((o, i) => i > previous && alarm(o, t, on));
      if (found < 0) {
        previous = Infinity;
        return false;
      }
      previous = found;
      return true;
    });
    let invalid = -1;
    for (let i = 1; i < rows.length; i++)
      if (
        rows[i].fault &&
        rows[i].alarmMemory &&
        rows[i].sampleSeq === rows[i - 1].sampleSeq &&
        rows[i].sampleTime === rows[i - 1].sampleTime &&
        rows[i].sampleValue === rows[i - 1].sampleValue &&
        rows[i].alarm === 'UNKNOWN' &&
        rows[i].blink &&
        rows[i].alarmConnected &&
        alarm(rows[i - 1], 30, true)
      ) {
        invalid = i;
        break;
      }
    const recover = rows.slice(invalid + 1).filter((o) => o.paired);
    return [
      !!marks.length,
      ...sequence,
      invalid >= 0,
      invalid >= 0 && recover.length >= 2 && recover.slice(0, 2).every((o) => alarm(o, 29, true)),
    ];
  }
  const dup = v.tickets.some(
    (t) =>
      t.effect === 'DUPLICATE' &&
      /^(ODBIJENO_DUPLIKAT|DUPLICATE_OR_OLD_ID)$/.test(t.reason ?? '') &&
      preserved(t) &&
      op.some((a) => a.id === t.id && a.session === t.session && a.issued < t.issued),
  );
  const rejected = (kind: string, pattern: RegExp) =>
    v.tickets.some((t) => t.effect === kind && pattern.test(t.reason ?? '') && preserved(t));
  const safe = id === 'V2.S',
    temp = safe ? 25.8 : 29;
  const pauses = v.pauses.filter(
    (p) =>
      p.previous &&
      p.missed &&
      !p.interrupted &&
      p.previous.online &&
      rows.some(
        (o) =>
          o.at > p.start && o.at < p.missed!.at && o.online && o.mode === 'MANUAL' && goal(o, temp, safe),
      ) &&
      goal(p.previous, temp, safe) &&
      p.previous.mode === 'MANUAL' &&
      (safe ? op : cl).some((t) => t.session === p.previous!.session && t.issued < p.start) &&
      goal(p.missed, temp, !safe),
  );
  const recovery = pauses.filter((p) => p.recovery && goal(p.recovery, temp, !safe));
  if (safe)
    return [
      !!marks.length,
      marks.some((o) => goal(o, temp, false) && o.mode === 'AUTO'),
      !!op.length,
      dup,
      rejected('EXPIRED', /^(ODBIJENO_STAROST|EXPIRED_CHALLENGE|EXPIRED_COMMAND)$/),
      !!au.length,
      !!pauses.length,
      !!recovery.length,
    ];
  if (id === 'V2.4')
    return [
      !!marks.length,
      !!op.length,
      !!cl.length,
      !!au.length,
      dup,
      rejected('UNKNOWN', /^(ODBIJENO_NAREDBA|BAD_ACTION)$/),
      !!pauses.length,
      !!recovery.length,
    ];
  const on = rows.findIndex((o) => alarm(o, 30, true));
  const freshManual = recovery.some((p) =>
    [...op, ...cl].some(
      (t) =>
        t.issued >= p.recovery!.at &&
        t.session === p.recovery!.session &&
        t.id > Math.max(0, ...v.tickets.filter((t) => t.issued < p.start).map((t) => t.id)),
    ),
  );
  return [
    !!marks.length,
    marks.some((o) => marks.some((m) => m.seq === o.seq + 1 && m.time > o.time)),
    !!op.length,
    !!cl.length,
    !!au.length,
    on >= 0 && rows.slice(on + 1).some((o) => alarm(o, 28, false)),
    !!pauses.length,
    freshManual,
  ];
}
export async function mqttChecks(
  key: string,
  p: Project,
  run: (t: Trial) => Promise<CheckResult>,
  version: number,
) {
  const id = key.split('/')[1] as MqttId,
    comparison = id === 'V2.3';
  const flags: boolean[] = [];
  for (let index = 0; index < (comparison ? 2 : 1); index++) {
    const http = comparison && !index;
    let saved: ReturnType<typeof savedTrial>, mqtt, network;
    try {
      saved = savedTrial(p, index);
      const raw = JSON.parse(p.files[trialFile(index)]);
      if (http) network = readRecipe(raw.network, p);
      else mqtt = readMqttRecipe(raw.mqtt, p);
    } catch {
      /* Keep separately captured evidence available. */
    }
    const result =
      saved && (network || mqtt)
        ? await run({ key, index, ...saved, network, mqtt, version, label: '' })
        : undefined;
    const length = http ? 5 : comparison ? 3 : 8;
    for (let i = 0; i < length; i++) flags.push(result?.conditions?.[i] === true);
  }
  flags.push(p.files[responseFile] === mqttDetails[id].answer);
  return mqttCriteria(id).map((c, i) => ({
    ...c,
    passed: flags[i],
    points: flags[i] ? c.maxPoints : 0,
    explanation: flags[i]
      ? i === 8
        ? 'Tumačenje je točno.'
        : 'Potvrđeno ponovnim izvođenjem spremljenog pokusa.'
      : 'Provjeri opis kriterija i usporedi ga sa svojim spremljenim dokazom.',
  }));
}
export function mqttExcerpt(v: MqttView) {
  const text = [
    'MQTT · ' +
      v.recipe.exercise +
      ' · u07 · ' +
      (v.recipe.profile === 'mp-mqtt-1' ? 'MicroPython' : 'Arduino/C++'),
    'Pokretanje ' + v.recipe.boot + ' · broker 1883 · nadzorna stranica 8081',
    'Teme ' + mqttBase(v.recipe.profile) + '{state, command, ack}',
  ];
  for (const o of v.observations)
    text.push(
      'Pokušaj #' +
        o.seq +
        ' · valjani uzorak #' +
        o.sampleSeq +
        ' · ' +
        o.time +
        ' ms · ' +
        (o.t == null
          ? 'nevaljano · posljednje valjano ' +
            (o.sampleValue === null
              ? '—'
              : o.sampleValue.toLocaleString('hr-HR') + ' °C, ' + o.sampleTime + ' ms')
          : o.t.toLocaleString('hr-HR') + ' °C') +
        ' · ' +
        (o.paired ? 'lokalno i mrežno' : 'lokalni zapis') +
        ' · ' +
        (o.online ? 'ONLINE' : 'OFFLINE') +
        ' ' +
        o.mode +
        '/' +
        (o.open ? 'OPEN' : 'CLOSED') +
        ' · LED21 ' +
        Number(o.led) +
        ' · alarm ' +
        o.alarm +
        ' · memorija ' +
        (o.alarmMemory ? 'ON' : 'OFF') +
        ' · LED47 ' +
        (o.fault && o.blink ? 'treperi' : Number(o.alarmLed)) +
        (v.marks.includes(o.seq) ? ' · označeno' : ''),
    );
  for (const t of v.tickets)
    text.push(
      t.effect +
        ' · command #' +
        t.id +
        ' → ' +
        (t.ackLine ? 'ack #' + t.id + ' ' + t.reason : 'BEZ POTVRDE') +
        (t.ackLine && v.selected.includes(t.ackLine) ? ' · označen par' : ''),
    );
  for (const p of v.pauses)
    text.push(
      'Pauza ' +
        p.start +
        ' ms · uzorak ' +
        (p.previous?.seq ?? '—') +
        ' → OFFLINE #' +
        (p.missed?.seq ?? '—') +
        ' → obnova ONLINE #' +
        (p.recovery?.seq ?? '—'),
    );
  return text.join('\n');
}
