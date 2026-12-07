import type {PathId} from './catalog';

export type ExtensionId = 'Z3.5' | 'Z6.6' | 'U5.4';
export type ExtensionSlot = 'A' | 'B' | 'N';
export type ExtensionSettings = Record<string, string>;
type Setting = {
  key: string;
  label: string;
  initial: string;
  options?: string[];
  slots?: ExtensionSlot[];
  placeholder?: string;
};
export interface ExtensionConfig {
  title: string;
  context: string;
  instructionsA: string;
  instructionsB: string;
  instructionsN: string;
  settings: Setting[];
  questions: [string, string];
  criteria: [string, string];
  compareQuestion: string;
  audio?: Array<{src: string; label: string}>;
}
export type ExtensionTrace = {columns: string[]; rows: string[][]};
export type ExtensionAnswers = {one: string; two: string; comparison: string};
type AnswersScore = [boolean, boolean, boolean, boolean, boolean];

const onBenches = 'Uključi svjetlo kod klupa.';
const arrivalRule = 'Posljednji dolazak';
const measuredRule = 'Najnovije vrijeme mjerenja';
const service = 'brava.skola.test';
const otherService = 'rasvjeta.skola.test';
const schoolRoot = 'Školski korijen';
const validFrom = '2026-10-01', validTo = '2026-10-31';
const trialDate = '2026-10-12', expiredDate = '2026-11-01';
const select = (key: string, label: string, options: string[]): Setting => ({key, label, options, initial: options[0]});

export const extensionScenarios: Record<ExtensionId, ExtensionConfig> = {
  'Z3.5': {
    title: 'Govorna naredba za dvije zone',
    context: 'Osvjetljenjem ploče i klupa upravljaju dva odvojena izlaza. Rječnik povezuje potpuni prijepis s jednom radnjom i jednom zonom. Za Ploču su već upisana pravila „uključi svjetlo kod ploče” i „isključi svjetlo kod ploče”. Dopuni pravila za Klupe. Kao sinonime možeš dodati upali i ugasi uz iste riječi za zonu, odvojene znakom |. Snimke možeš poslušati ili pročitati njihov prijepis.',
    instructionsA: 'Počni s oba izlaza na 0. Upiši oba puna pravila za Klupe i pošalji prijepis snimke A. Prati koji se izlaz prvi mijenja. Na kraju traga pogledaj čuva li odustajanje već postignuto stanje.',
    instructionsB: 'Zadrži isti rječnik i istu radnju. U prvom prijepisu ukloni samo riječi „kod klupa”. Drugi prijepis neka bude puna naredba za uključenje Klupa. Usporedi stanje prije i nakon pojašnjenja. Zaseban zahtjev na kraju niza prekini riječju „Odustani”.',
    instructionsN: 'U novoj sceni Ploča počinje na 0, a Klupe na 1. Upiši potpunu naredbu za uključenje Ploče. Nakon nje simulator šalje nepotpun zahtjev za isključenje i odustaje. Provjeri oba izlaza.',
    settings: [
      {key: 'benchOn', label: 'Vlastito pravilo za Klupe · uključi', initial: '', placeholder: 'glagol + svjetlo kod klupa'},
      {key: 'benchOff', label: 'Vlastito pravilo za Klupe · isključi', initial: '', placeholder: 'glagol + svjetlo kod klupa'},
      {key: 'first', label: 'Prvi prijepis za A ili B', initial: onBenches, slots: ['A', 'B']},
      {key: 'clarify', label: 'Sljedeća puna naredba za Klupe', initial: onBenches, slots: ['A', 'B']},
      {key: 'independent', label: 'Naredba za drugu zonu u novoj sceni', initial: '', slots: ['N']},
    ],
    audio: [
      {src: 'us2-audio/glas_A.wav', label: 'A · Uključi svjetlo kod klupa.'},
      {src: 'us2-audio/glas_B.wav', label: 'B · Uključi svjetlo.'},
    ],
    questions: ['Koje su vrijednosti odmah nakon prve naredbe u A? Upiši dvije znamenke odvojene zarezom redom Ploča, Klupe.',
      'U novoj sceni N očitaj oba izlaza nakon odustajanja. Upiši Ploča, Klupe.'],
    criteria: ['Potpuna naredba uključuje samo imenovanu zonu.', 'Nepotpuna ili napuštena naredba čuva prethodno stanje obiju zona.'],
    compareQuestion: 'U kojem se retku prvi put razlikuju izlazi A i B i što u prijepisu B nedostaje? Upiši broj retka i jednu riječ (radnja ili zona). Početno stanje je prvi redak.',
  },
  'Z6.6': {
    title: 'Zakašnjeli uzorak u plasteniku',
    context: 'Čvor P1 mjeri vlagu i lokalno uključuje alarm ispod 30 %. Dostava može kasniti. Svaki primljeni uzorak ide u povijest. Jedan pokazivač iz te povijesti određuje što prikazuje udaljeni zaslon. Starost dobiješ oduzimanjem vremena mjerenja prikazanog uzorka od vremena promatranja. Točno 60 s još je svježe.',
    instructionsA: 'Odaberi posljednji dolazak. Zadaj promet s mjerenjem iz 08:03 dostavljenim prije mjerenja iz 08:02. Za svaki primitak prati povijest, zaslon i stanje lokalnog alarma.',
    instructionsB: 'Ponovi isti promet i promijeni samo pravilo odabira zapisa na najnovije vrijeme mjerenja. Označi prvi različiti udaljeni pokazivač i usporedi povijest.',
    instructionsN: 'Zadrži pravilo iz B i zakaži novo mjerenje u 08:04. Provjeri postaje li ono aktualno. Zatim pusti sat do starosti 60 i 61 s. U dodatnoj probi odaberi preskočenu dostavu i prati što proizlazi iz samog povratka veze.',
    settings: [
      select('policy', 'Pravilo udaljenog pokazivača', [arrivalRule, measuredRule]),
      select('order', 'Dostava uzorka izmjerenog u 08:02', ['Nakon onoga iz 08:03', 'Prije onoga iz 08:03', 'Preskočena']),
      {...select('newDelivery', 'Dostava novog uzorka u neovisnoj probi', ['Novo mjerenje u 08:04', 'Bez novog mjerenja']), slots: ['N']},
    ],
    questions: ['Koje je vrijeme mjerenja na zaslonu nakon druge dostave u A? Odgovori u obliku hh:mm.',
      'Koliko je zapisa u povijesti nakon druge dostave u B i koje je vrijeme mjerenja na zaslonu nakon nove dostave u N? Upiši broj i hh:mm.'],
    criteria: ['Razlikuje vrijeme mjerenja i redoslijed dostave.', 'Čuva povijest i ažurira pokazivač na sljedećem novijem mjerenju.'],
    compareQuestion: 'Uz koji se primljeni ID prvi put razlikuju udaljeni pokazivači? Upiši ID i vrijeme mjerenja koje je u B ostalo na zaslonu.',
  },
  'U5.4': {
    title: 'Identitet usluge i ovlast za upravljanje bravom',
    context: 'Klijent traži bravu brava.skola.test. Kartica usluge nosi ime, korijen povjerenja i razdoblje valjanosti od 1. do 31. listopada 2026. uključivo. Najprije se uspoređuje ime i poznati korijen te provjerava lokalni datum. Samo nakon prihvata te veze ispituje se ovlast. Obje prijavljene uloge smiju čitati, a samo operater smije otključati. Svaka proba počinje sa zaključanom virtualnom bravom.',
    instructionsA: 'Postavi ispravno ime, školski korijen i lokalni datum 12. listopada. Kao operater zatraži otključavanje. Prati u kojoj fazi program izdaje naredbu.',
    instructionsB: 'Zadrži datum, korijen, ulogu i radnju. Promijeni samo ime na kartici u rasvjeta.skola.test. U dnevniku pronađi prvu odbijenu fazu i provjeri je li program stigao do provjere korisničke ovlasti.',
    instructionsN: 'Vrati ispravno ime i poznati korijen. Za probu isteka pomakni lokalni datum na 1. studenoga. Zasebne dvije probe čitatelja počinju s ispravnim datumom i zaključanom bravom: jednu izvedi za otključavanje, a drugu za dopušteno očitanje.',
    settings: [
      select('name', 'Ime na kartici usluge', [service, otherService]),
      select('root', 'Korijen na kartici', [schoolRoot, 'Drugi korijen']),
      {...select('date', 'Lokalni datum u A ili B', [trialDate, validFrom, validTo, expiredDate, '2026-09-30']), slots:['A','B']},
      {...select('role', 'Prijavljena uloga u A ili B', ['Operater', 'Čitatelj']), slots:['A','B']},
      {...select('action', 'Radnja u A ili B', ['Otključaj', 'Očitaj']), slots:['A','B']},
      {...select('newDate', 'Lokalni datum u neovisnoj probi isteka', [trialDate, expiredDate, validTo]), slots: ['N']},
    ],
    questions: ['Na kojoj se fazi prvi put odbija zahtjev B? Upiši naziv uvjeta s kartice (ime, korijen, rok ili ovlast).',
      'Što pri ispravnom certifikatu čitatelju onemogućuje otključavanje i dopušta li mu se čitanje? Upiši naziv uvjeta i da ili ne.'],
    criteria: ['Određuje koji podatak o identitetu sprječava uspostavu veze.', 'Razlikuje istek, odbijenu ovlast i dopušteno čitanje bez promjene izlaza.'],
    compareQuestion: 'U kojem se retku prvi put razlikuju odluke A i B i je li ovlast u B provjerena? Upiši broj i da ili ne. Početno stanje je prvi redak.',
  },
};

const greenhouseVoice: ExtensionConfig = {
  ...extensionScenarios['Z3.5'],
  title: 'Rasvjeta dviju gredica',
  context: 'Sjeverna i južna gredica imaju odvojene svjetiljke. Za sjevernu gredicu već postoje pravila „uključi svjetlo na sjevernoj gredici” i „isključi svjetlo na sjevernoj gredici”. Dopuni ista dva pravila za južnu gredicu. Sinonime upali i ugasi dodaj kao cjelovite izraze razdvojene znakom |. Svaki prijepis možeš pročitati i upisati.',
  instructionsA: 'Počni s ugašenim svjetlima. Dopuni rječnik pa pošalji „Uključi svjetlo na južnoj gredici.” Prati izlaze za obje gredice.',
  instructionsB: 'Zadrži isti rječnik. Pošalji „Uključi svjetlo.” i pojasni istom punom naredbom za južnu gredicu. Na kraju traga pogledaj učinak odustajanja od sljedećeg zahtjeva.',
  instructionsN: 'Sjeverna svjetiljka počinje na 0, južna na 1. Naredi uključenje sjeverne svjetiljke. Zatim provjeri učinak odustajanja od nepotpunog zahtjeva za isključenje.',
  questions: ['Koje su vrijednosti odmah nakon prve naredbe u A? Upiši dvije znamenke odvojene zarezom redom Sjeverna, Južna.',
    'U novoj sceni N očitaj oba izlaza nakon odustajanja. Upiši Sjeverna, Južna.'],
  audio: [{src:'us2-audio/glas_B.wav',label:'B · Uključi svjetlo.'}],
  settings: [
    {key:'benchOn',label:'Vlastito pravilo za južnu gredicu · uključi',initial:'',placeholder:'glagol + svjetlo na južnoj gredici'},
    {key:'benchOff',label:'Vlastito pravilo za južnu gredicu · isključi',initial:'',placeholder:'glagol + svjetlo na južnoj gredici'},
    {key:'first',label:'Prvi prijepis za A ili B',initial:'Uključi svjetlo na južnoj gredici.',slots:['A','B']},
    {key:'clarify',label:'Puna naredba za južnu gredicu',initial:'Uključi svjetlo na južnoj gredici.',slots:['A','B']},
    {key:'independent',label:'Naredba za sjevernu gredicu u novoj sceni',initial:'',slots:['N']},
  ],
};
const greenhousePackets: ExtensionConfig = {
  ...extensionScenarios['Z6.6'],
  context: 'Gredica G2 ima senzor vlage i lokalni alarm koji se uključuje ispod 30 %. Središnji zaslon dobiva poruke nakon dostave. Paketi ovog čvora imaju vlastite ID-ove. Udaljena vrijednost ima starost od trenutka mjerenja do promatranja. Točno 60 s još je svježe.',
};

export function extensionConfig(id: ExtensionId, path: PathId = 'us2'): ExtensionConfig {
  if (path === 'iot2' && id === 'Z3.5') return greenhouseVoice;
  if (path === 'iot2' && id === 'Z6.6') return greenhousePackets;
  return extensionScenarios[id];
}

const voiceZones = {
  us2: {labels:['Ploča','Klupe'], suffixes:['kod ploče','kod klupa']},
  iot2: {labels:['Sjeverna','Južna'], suffixes:['na sjevernoj gredici','na južnoj gredici']},
};

export function isExtension(id: string): id is ExtensionId {
  return Object.hasOwn(extensionScenarios, id);
}

function normalized(text: string): string {
  return text.toLocaleLowerCase('hr').normalize('NFC').trim().replace(/[.!?]+$/u, '').trim().replace(/\s+/gu, ' ');
}
function dictionary(settings: ExtensionSettings, path: PathId) {
  const commands = new Map<string, {zone: number; on: number}>();
  const {suffixes} = voiceZones[path];
  const rules = ['uključi svjetlo ' + suffixes[0], 'isključi svjetlo ' + suffixes[0], settings.benchOn, settings.benchOff];
  for (const [i, rule] of rules.entries()) {
    if (!rule?.trim()) throw Error('Dopuni oba pravila druge zone prije obrade.');
    for (const raw of rule.split('|')) {
      const phrase = normalized(raw);
      const parts = /^(uključi|upali|isključi|ugasi) svjetlo (.+)$/u.exec(phrase);
      if (!parts) throw Error('Pravilo mora biti potpuna naredba za svjetlo i jednu zonu.');
      const zone = suffixes.indexOf(parts[2]);
      const on = ['uključi', 'upali'].includes(parts[1]) ? 1 : 0;
      if (zone !== Math.floor(i / 2) || on !== 1 - i % 2) throw Error('Provjeri zonu i radnju u vlastitom pravilu.');
      if (commands.has(phrase)) throw Error('Isti izraz upiši samo jednom.');
      commands.set(phrase, {zone, on});
    }
  }
  return commands;
}

function voiceTrace(slot: ExtensionSlot, settings: ExtensionSettings, path: PathId) {
  const lookup = dictionary(settings, path);
  const {labels} = voiceZones[path];
  const levels = slot === 'N' ? [0, 1] : [0, 0];
  const rows = [['1', 'Početno stanje', '—', ...levels.map(String)]];
  const utterances = slot === 'N'
    ? [settings.independent, 'Isključi svjetlo.', 'Odustani.']
    : [settings.first, settings.clarify, 'Isključi svjetlo.', 'Odustani.'];
  let waiting = false;
  for (const raw of utterances) {
    if (!raw?.trim()) throw Error('Prije obrade upiši prijepis za taj pokus.');
    const phrase = normalized(raw);
    const command = lookup.get(phrase);
    let response: string;
    if (command) {
      levels[command.zone] = command.on;
      response = (waiting ? 'Pojašnjenje prihvaćeno' : 'Prihvaćeno') + ' · ' + labels[command.zone];
      waiting = false;
    } else if (phrase === 'odustani') {
      response = waiting ? 'Odustajanje · zahtjev zatvoren' : 'Nema otvorenog zahtjeva';
      waiting = false;
    } else {
      response = /^(uključi|upali|isključi|ugasi) svjetlo$/u.test(phrase)
        ? 'Potrebna dopuna · koja zona?' : 'Nepoznat izraz · ponovi punu naredbu';
      waiting = true;
    }
    rows.push([String(rows.length + 1), raw, response, ...levels.map(String)]);
  }
  return {columns: ['Redak', 'Primljeni prijepis', 'Odgovor sučelja', 'Q ' + labels[0], 'Q ' + labels[1]], rows};
}

type Sample = {id: string; at: number; moisture: number};
const panelSamples: Sample[] = [
  {id: 'P1-02', at: 120, moisture: 44}, {id: 'P1-03', at: 180, moisture: 24}, {id: 'P1-04', at: 240, moisture: 35},
];
const gardenSamples: Sample[] = [
  {id: 'G2-121', at: 120, moisture: 39}, {id: 'G2-122', at: 180, moisture: 27}, {id: 'G2-123', at: 240, moisture: 38},
];
type PacketEvent = {at: number; type: 'sample' | 'delivery' | 'observe' | 'link'; sample?: Sample};
function timeOfDay(seconds: number) {
  return '08:' + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
}
function packetTrace(slot: ExtensionSlot, settings: ExtensionSettings, path: PathId): ExtensionTrace {
  const [early, recent, next] = path === 'iot2' ? gardenSamples : panelSamples;
  const events: PacketEvent[] = [
    {at: early.at, type: 'sample', sample: early}, {at: recent.at, type: 'sample', sample: recent},
    {at: 185, type: 'delivery', sample: recent},
  ];
  if (settings.order === 'Preskočena') events.push({at: 181, type: 'link'});
  else events.push({at: settings.order === 'Nakon onoga iz 08:03' ? 192 : 125, type: 'delivery', sample: early});
  if (slot === 'N' && settings.newDelivery === 'Novo mjerenje u 08:04') {
    events.push({at: next.at, type: 'sample', sample: next}, {at: 245, type: 'delivery', sample: next},
      {at: 300, type: 'observe'}, {at: 301, type: 'observe'});
  } else events.push({at: 240, type: 'observe'}, {at: 241, type: 'observe'});

  let local: Sample | undefined, current: Sample | undefined;
  const history: Sample[] = [];
  const rows = events.sort((a, b) => a.at - b.at).map(event => {
    const {at, type, sample} = event;
    if (type === 'sample') local = sample;
    if (type === 'delivery' && sample) {
      history.push(sample);
      if (settings.policy === arrivalRule || !current || sample.at > current.at) current = sample;
    }
    const age = current ? at - current.at : undefined;
    const eventLabel = {sample: 'Mjerenje', delivery: 'Dostava', observe: 'Prolazak vremena', link: 'Povratak veze'}[type];
    return [timeOfDay(at), eventLabel, sample?.id ?? '—', sample ? timeOfDay(sample.at) : '—',
      local ? local.moisture + ' %' : '—', local ? (local.moisture < 30 ? '1' : '0') : '—',
      history.map(s => s.id).join(', ') || '—', current?.id ?? '—', current ? timeOfDay(current.at) : '—',
      age === undefined ? '—' : String(age), age === undefined ? '—' : age > 60 ? 'zastarjelo' : 'svježe'];
  });
  return {columns: ['Sat događaja', 'Događaj', 'ID događaja', 'Mjereno u', 'Lokalna vlaga', 'Lokalni alarm',
    'Povijest dostave', 'ID na zaslonu', 'Mjereno na zaslonu', 'Starost (s)', 'Svježina'], rows};
}

type AccessProbe = {name: string; root: string; date: string; role: string; action: string};
function accessRows(probe: AccessProbe, label: string) {
  const {name, root, date, role, action} = probe;
  const identity = [
    ['Ime', name + ' / očekivano ' + service, name === service],
    ['Korijen', root + ' / poznat ' + schoolRoot, root === schoolRoot],
    ['Rok', date + ' / ' + validFrom + ' – ' + validTo, date >= validFrom && date <= validTo],
  ] as const;
  const rows: string[][] = [];
  let connected = true;
  const append = (stage: string, value: string, result: string, output = 'zaključano') =>
    rows.push([label, String(rows.length + 1), date, stage, value, result, output]);
  append('Početno stanje', action + ' · ' + role, 'početak');
  for (const [stage, value, pass] of identity) {
    append(stage, value, !connected ? 'preskočeno' : pass ? 'prolazi' : 'odbijeno');
    connected &&= pass;
  }
  const allowed = action === 'Očitaj' || role === 'Operater';
  append('Veza', service, connected ? 'prihvaćena' : 'odbijena');
  append('Ovlast', role + ' · ' + action, !connected ? 'nije provjerena' : allowed ? 'dopušteno' : 'odbijeno');
  const granted = connected && allowed;
  const unlock = granted && action === 'Otključaj';
  append('Izlaz', action, !granted ? 'bez naredbe i podatka o stanju' : unlock ? 'naredba za otključavanje' :
    'odgovor: zaključano', unlock ? 'otključano' : 'zaključano');
  return rows;
}
function securityTrace(slot: ExtensionSlot, settings: ExtensionSettings): ExtensionTrace {
  const {name, root, date, role, action, newDate} = settings;
  const probe = {name, root, date, role, action};
  const rows = slot !== 'N' ? accessRows(probe, slot) : [
    ...accessRows({...probe, date: newDate, role: 'Operater', action: 'Otključaj'}, 'Istek'),
    ...accessRows({...probe, date: trialDate, role: 'Čitatelj', action: 'Otključaj'}, 'Ovlast'),
    ...accessRows({...probe, date: trialDate, role: 'Čitatelj', action: 'Očitaj'}, 'Čitanje'),
  ];
  return {columns: ['Proba', 'Redak probe', 'Lokalni datum', 'Faza', 'Provjeravano svojstvo', 'Odluka ili odgovor', 'Stanje brave'], rows};
}

// The UI and the school grader replay the same finite, deterministic simulation.
// Only plain text controls declared by the activity influence the model.
function readSettings(id: ExtensionId, raw: ExtensionSettings, path: PathId): ExtensionSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Nedostaju postavke pokusa.');
  return Object.fromEntries(extensionConfig(id, path).settings.map(({key, initial, options}) => {
    const value = Object.hasOwn(raw, key) ? raw[key] : initial;
    if (typeof value !== 'string' || value.length > 256 || (options && !options.includes(value)))
      throw Error('Provjeri vrijednost postavke ' + key + '.');
    return [key, value];
  }));
}

export function runExtension(id: ExtensionId, slot: ExtensionSlot, raw: ExtensionSettings, path: PathId = 'us2'): ExtensionTrace {
  if (!isExtension(id) || !['A', 'B', 'N'].includes(slot)) throw Error('Nepoznat pokus.');
  const settings = readSettings(id, raw, path);
  if (id === 'Z3.5') return voiceTrace(slot, settings, path);
  if (id === 'Z6.6') return packetTrace(slot, settings, path);
  return securityTrace(slot, settings);
}

type Recording = {settings: ExtensionSettings; rows: string[][]};
function recording(id: ExtensionId, slot: ExtensionSlot, raw: ExtensionSettings | undefined, path: PathId): Recording | undefined {
  if (!raw) return undefined;
  try {
    const settings = readSettings(id, raw, path);
    return {settings, rows: runExtension(id, slot, settings, path).rows};
  } catch {
    return undefined;
  }
}
function wordAnswer(value: string) {
  return normalized(value).normalize('NFD').replace(/\p{M}/gu, '').replace(/[.,;:!?–—/()=→-]+/g, ' ')
    .trim().replace(/\s+/gu, ' ');
}
function pair(answer: string, a: string, b: string) {
  return wordAnswer(answer) === a + ' ' + b;
}
function voiceScore(A: Recording | undefined, B: Recording | undefined, N: Recording | undefined,
  answers: ExtensionAnswers, path: PathId): AnswersScore {
  const full = voiceZones[path].suffixes[1];
  const aFirst = A?.rows[1], bFirst = B?.rows[1];
  const aOK = !!A && !!aFirst && aFirst[3] === '0' && aFirst[4] === '1' &&
    normalized(A.settings.first).endsWith(' ' + full) && A.rows[2][4] === '1' &&
    normalized(A.settings.first) === normalized(A.settings.clarify);
  const bOK = !!B && !!bFirst && bFirst[2] === 'Potrebna dopuna · koja zona?' &&
    bFirst[3] === '0' && bFirst[4] === '0' && B.rows[2][2].startsWith('Pojašnjenje prihvaćeno') &&
    B.rows[2][3] === '0' && B.rows[2][4] === '1' && B.rows[4][2].startsWith('Odustajanje');
  const matched = aOK && bOK && !!A && !!B && A.settings.benchOn === B.settings.benchOn &&
    A.settings.benchOff === B.settings.benchOff && normalized(A.settings.clarify) === normalized(B.settings.clarify) &&
    normalized(A.settings.first) === normalized(B.settings.first) + ' ' + full;
  const nEnd = N?.rows.at(-1);
  const nOK = !!N && N.rows[1][3] === '1' && N.rows[1][4] === '1' &&
    N.rows[2][2] === 'Potrebna dopuna · koja zona?' && !!nEnd && nEnd[2].startsWith('Odustajanje') &&
    nEnd[3] === '1' && nEnd[4] === '1' && !!B && B.settings.benchOn === N.settings.benchOn &&
    B.settings.benchOff === N.settings.benchOff;
  return [aOK, aOK && pair(answers.one, aFirst![3], aFirst![4]), bOK && nOK && pair(answers.two, nEnd![3], nEnd![4]),
    bOK, matched && /^2 (zona|zone|naziv zone)$/.test(wordAnswer(answers.comparison))];
}
function packetScore(A: Recording | undefined, B: Recording | undefined, N: Recording | undefined,
  answers: ExtensionAnswers, path: PathId): AnswersScore {
  const [early, recent, next] = path === 'iot2' ? gardenSamples : panelSamples;
  const aSecond = A?.rows.filter(row => row[1] === 'Dostava')[1];
  const bSecond = B?.rows.filter(row => row[1] === 'Dostava')[1];
  const nThird = N?.rows.filter(row => row[1] === 'Dostava')[2];
  const aOK = !!aSecond && aSecond[2] === early.id && aSecond[7] === early.id && A?.settings.policy === arrivalRule;
  const bOK = !!bSecond && bSecond[2] === early.id && bSecond[7] === recent.id && B?.settings.policy === measuredRule;
  const nOK = !!nThird && nThird[7] === next.id && nThird[6].split(', ').length === 3 && N?.settings.policy === measuredRule;
  const secondTime = aSecond?.[8].slice(0,5);
  const newTime = nThird?.[8].slice(0,5);
  const ans = (s: string) => s.trim().toLocaleUpperCase('hr').replace(/[.,;\s]+/g,' ').replace(/\s*\/\s*/g,' ').trim();
  const compTime = bSecond?.[8].slice(0,5);
  const marked = aOK && bOK && !!A && !!B && A.settings.order === B.settings.order &&
    A.rows.every((row,i) => row[5] === B.rows[i]?.[5]) &&
    ans(answers.comparison) === early.id + ' ' + compTime;
  return [aOK, aOK && ans(answers.one) === secondTime,
    bOK && nOK && ans(answers.two) === bSecond![6].split(', ').length + ' ' + newTime, bOK, marked];
}
function securityScore(A: Recording | undefined, B: Recording | undefined, N: Recording | undefined,
  answers: ExtensionAnswers): AnswersScore {
  const aOK = !!A && A.settings.date === trialDate && A.rows[6][6] === 'otključano';
  const bOK = !!B && B.settings.name === otherService && B.settings.root === schoolRoot &&
    B.settings.date === trialDate && B.settings.role === 'Operater' && B.settings.action === 'Otključaj' &&
    B.rows[1][5] === 'odbijeno' && B.rows[5][5] === 'nije provjerena' && B.rows[6][6] === 'zaključano';
  const nOK = !!N && N.rows.some(r => r[0] === 'Istek' && r[3] === 'Rok' && r[5] === 'odbijeno') &&
    N.rows.some(r => r[0] === 'Ovlast' && r[3] === 'Ovlast' && r[5] === 'odbijeno') &&
    N.rows.some(r => r[0] === 'Čitanje' && r[5] === 'odgovor: zaključano');
  return [aOK, bOK && /^(ime|ime usluge)$/.test(wordAnswer(answers.one)),
    nOK && /^(ovlast|uloga|korisnicka ovlast) da$/.test(wordAnswer(answers.two)), bOK,
    aOK && bOK && pair(answers.comparison, '2', 'ne')];
}
export function gradeExtension(id: ExtensionId, a: ExtensionSettings | undefined, b: ExtensionSettings | undefined,
  n: ExtensionSettings | undefined, answers: ExtensionAnswers, path: PathId = 'us2'): AnswersScore {
  const A = recording(id, 'A', a, path), B = recording(id, 'B', b, path), N = recording(id, 'N', n, path);
  if (id === 'Z3.5') return voiceScore(A, B, N, answers, path);
  if (id === 'Z6.6') return packetScore(A, B, N, answers, path);
  return securityScore(A, B, N, answers);
}
