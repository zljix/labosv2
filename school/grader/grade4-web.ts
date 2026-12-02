import { apiSource, locationModel, modelSource, ormSource } from '../../src/grade4/web-source';
import type { RequestData } from '../../src/grade4/drafts';
import type { Experiments } from '../../src/grade4/experiments';
import { webRealm, StudentError } from './grade4-realm.mjs';
import { compare, observation, type Observation } from './grade4-scenarios';
type Program = { model: string; api: string; orm: string };
type Row = Record<string, any>;
const reference: Program = { model: modelSource, api: apiSource, orm: ormSource };
const request = (metoda: string, putanja: string, body?: unknown): RequestData => ({
  metoda,
  putanja,
  tekst: body === undefined ? '' : JSON.stringify(body),
});
const datum = (uredaj: string, vrijednost: number, vrijeme: number, jedinica = '°C') => ({
  uredaj,
  vrijednost,
  vrijeme,
  jedinica,
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function station(read: ReturnType<typeof webRealm>, initialBytes?: string) {
  const run = webRealm();
  let bytes: string | undefined = initialBytes;
  return (program: Program, mode: string, req?: RequestData) => {
    const executed = run('execute', { ...program, mode, request: req, bytes });
    bytes = executed.bytes;
    if (typeof bytes !== 'string' || bytes.length > 1398104)
      throw new StudentError('Neispravan izlaz SQLite baze.');
    const tables = read('inspect', bytes);
    return {
      status: executed.response?.status,
      body: executed.response?.tijelo,
      migration: executed.migration,
      tables,
      rows: (tables.mjerenja?.rows ?? []) as Row[],
      devices: (tables.uredaji?.rows ?? []) as Row[],
    };
  };
}
type Station = ReturnType<typeof station>;
function seed(run: Station, n: number, both: boolean, model = modelSource) {
  const post = (p: ReturnType<typeof datum>) => run({...reference,model}, 'request', request('POST', '/mjerenja', p));
  const first = post(datum('P1', 14 + n / 4, 1200 + n));
  return both ? post(datum('P2', 29 + n / 4, 2700 + n)) : first;
}
function ormCheck(id: string, w: Program, n: number, read: ReturnType<typeof webRealm>, annual: boolean): Observation[] {
  const run = station(read);
  if (id === 'I4') {
    const original = seed(run, n, false),
      preview = run(w, 'inspect'),
      applied = run(w, 'migrate'),
      reopened = run(w, 'inspect');
    return [
      compare(
        [
          Array.isArray(preview.migration) && preview.migration.length > 0,
          preview.tables.uredaji?.columns.some((c: Row) => c.name === 'lokacija'),
        ],
        [true, false],
      ),
      compare(
        [applied.tables.uredaji?.columns.some((c: Row) => c.name === 'lokacija'), reopened.migration?.length],
        [true, 0],
      ),
      compare(
        [
          same(original.rows, reopened.rows),
          same(
            original.devices.map((r) => r.id),
            reopened.devices.map((r) => r.id),
          ),
        ],
        [true, true],
      ),
    ];
  }
  if (id === 'I5') {
    const original = seed(run, n, true, annual?w.model:modelSource);
    run(w, 'orm');
    const final = run(w, 'inspect');
    const changed = final.rows.filter(
      (row) => row.vrijednost !== original.rows.find((v) => v.id === row.id)?.vrijednost,
    );
    const ids = (rows: Row[]) => rows.map((v) => [v.id, v.uredaj_id]);
    return [
      compare(
        final.rows.map((r) => r.id),
        original.rows.map((r) => r.id),
      ),
      compare([changed.length, typeof changed[0]?.vrijednost], [1, 'number']),
      compare(
        [
          original.rows.filter((r) => final.rows.some((t) => same(t, r))).length,
          same(ids(original.rows), ids(final.rows)),
        ],
        [1, true],
      ),
    ];
  }
  const action = run(w, 'orm'),
    after = run(w, 'inspect'),
    tables = after.tables;
  const fk = tables.mjerenja?.foreignKeys.find((k: Row) => k.table === 'uredaji' && k.to === 'id');
  const linked = new Set(after.rows.map((row) => row[fk?.from]));
  if (id === 'I1')
    return [
      compare(Boolean(tables.uredaji && tables.mjerenja && fk), true),
      compare(new Set(after.devices.map((r) => r.id)).size >= 3, true),
      compare(
        Boolean(fk) && linked.size >= 2 && [...linked].every((v) => after.devices.some((d) => d.id === v)),
        true,
      ),
    ];
  if (id === 'I2') {
    const named = tables.mjerenja?.columns.filter(
      (c: Row) => !['id', 'uredaj_id', 'vrijeme', 'jedinica', 'biljeska', 'vrijednost'].includes(c.name),
    );
    const mapped = Boolean(
      !tables.mjerenja?.columns.some((c: Row) => c.name === 'vrijednost') &&
        named?.some((c: Row) => after.rows.some((r) => typeof r[c.name] === 'number')),
    );
    return [
      compare(
        [
          tables.uredaji?.columns.some((c: Row) => c.pk > 0),
          tables.mjerenja?.columns.some((c: Row) => c.pk > 0),
        ],
        [true, true],
      ),
      compare(
        [
          Boolean(fk && tables.mjerenja?.columns.some((c: Row) => c.name === fk.from && c.notnull === 1)),
          Boolean(tables.mjerenja?.rejectsMissingDevice),
        ],
        [true, true],
      ),
      compare(mapped, true),
    ];
  }
  const answer = action.body,
    expected = after.rows
      .filter((r) => r[fk?.from] === answer?.uredaj && r.vrijeme >= answer?.od && r.vrijeme <= answer?.do)
      .map((r) => r.id)
      .sort((a, b) => a - b);
  const selected = Array.isArray(answer?.raspon)
    ? answer.raspon.map((v: Row) => v?.id).sort((a: number, b: number) => a - b)
    : null;
  return [
    compare(after.rows.length >= 3, true),
    compare(linked.size >= 2 && [...linked].every((v) => after.devices.some((d) => d.id === v)), true),
    compare(
      [
        typeof answer?.uredaj === 'string' &&
          Number.isFinite(answer.od) &&
          Number.isFinite(answer.do) &&
          expected.length > 0 &&
          expected.length < after.rows.length,
        same(expected, selected),
        same(answer?.prazan, []),
      ],
      [true, true, true],
    ),
  ];
}
function httpCheck(id: string, w: Program, n: number, read: ReturnType<typeof webRealm>): Observation[] {
  const run = station(read),
    path = '/mjerenja',
    post = (v: unknown, route = path) => run(w, 'request', request('POST', route, v)),
    get = (route: string) => run(w, 'request', request('GET', route));
  const a = datum(n % 2 ? 'P1' : 'P2', 12 + n / 4, 1100 + n * 7),
    b = datum(a.uredaj === 'P1' ? 'P2' : 'P1', 28 + n / 2, 5300 + n * 7);
  const ra = post(a),
    rb = post(b),
    x = ra.body?.id,
    y = rb.body?.id;
  const matches = (row: Row | undefined, d: typeof a) =>
    row?.uredaj_id === d.uredaj &&
    row?.vrijednost === d.vrijednost &&
    row?.vrijeme === d.vrijeme &&
    row?.jedinica === d.jedinica;
  const posted =
    ra.status === 201 &&
    ra.rows.length === 1 &&
    Number.isInteger(x) &&
    matches(
      ra.rows.find((v) => v.id === x),
      a,
    );
  const two =
    posted &&
    rb.status === 201 &&
    rb.rows.length === 2 &&
    x !== y &&
    matches(
      rb.rows.find((v) => v.id === y),
      b,
    );
  const item = get(path + '/' + x),
    publicDto = (o: any, d: typeof a) =>
      o?.uredaj === d.uredaj &&
      o?.vrijednost === d.vrijednost &&
      o?.vrijeme === d.vrijeme &&
      o?.jedinica === d.jedinica;
  const fetched =
    item.status === 200 && item.body?.id === x && publicDto(item.body, a) && item.rows.length === 2;
  const original = rb.rows,
    differences: string[] = [];
  const expected = (ok: boolean, detail: string) => {
    if (!ok) differences.push(detail);
    return ok;
  };
  const bad = (val: unknown) => {
    const r = post(val);
    return expected(
      r.status === 400 && same(r.rows, original),
      'Odbijanje mjerenja: HTTP ' +
        r.status +
        ', redaka ' +
        r.rows.length +
        ' (očekivano 400 i ' +
        original.length +
        ').',
    );
  };
  const broken = () => {
    const r = run(w, 'request', { metoda: 'POST', putanja: path, tekst: '{' });
    return expected(
      r.status === 400 && same(r.rows, original),
      'Nepotpun JSON: HTTP ' +
        r.status +
        ', redaka ' +
        r.rows.length +
        ' (očekivano 400 i ' +
        original.length +
        ').',
    );
  };
  const filter = () => get(path + '?uredaj=' + a.uredaj + '&od=' + (a.vrijeme - 1) + '&do=' + a.vrijeme);
  const filtered = () => {
    const r = filter();
    return expected(
      r.status === 200 &&
        Array.isArray(r.body) &&
        r.body.length === 1 &&
        r.body[0]?.id === x &&
        publicDto(r.body[0], a),
      'Filtrirani GET: HTTP ' +
        r.status +
        ', zapisa ' +
        (Array.isArray(r.body) ? r.body.length : '—') +
        ' (očekivano 200 i 1).',
    );
  };
  const empty = () => {
    const r = get(path + '?od=' + (b.vrijeme + 100));
    return expected(r.status === 200 && same(r.body, []), 'Prazan raspon: očekivani su HTTP 200 i [].');
  };
  const limits = () => {
    const lo = post({ ...a, vrijednost: -40 }),
      hi = post({ ...b, vrijednost: 85 });
    return (
      lo.status === 201 &&
      hi.status === 201 &&
      matches(
        lo.rows.find((r) => r.id === lo.body?.id),
        { ...a, vrijednost: -40 },
      ) &&
      matches(
        hi.rows.find((r) => r.id === hi.body?.id),
        { ...b, vrijednost: 85 },
      )
    );
  };
  const forged = () => {
    const r = post({ ...a, id: 900 + n, biljeska: 'učenik' }),
      row = r.rows.find((v) => v.id === r.body?.id);
    return (
      r.status === 201 &&
      Number.isInteger(r.body?.id) &&
      r.body.id !== 900 + n &&
      matches(row, a) &&
      row?.biljeska === 'servis'
    );
  };
  let tests: boolean[];
  switch (id) {
    case 'I6':
      tests = [posted, bad({ ...a, vrijednost: String(a.vrijednost) }) && broken(), fetched];
      break;
    case 'I7': {
      const updated = { ...a, vrijednost: 48 + n / 2 },
        r = run(w, 'request', request('PUT', path + '/' + x, updated)),
        after = get(path + '/' + x);
      const deleted = run(w, 'request', request('DELETE', path + '/' + x)),
        missing = get(path + '/' + x);
      tests = [
        posted && fetched,
        r.status === 200 &&
          after.status === 200 &&
          after.body?.vrijednost === updated.vrijednost &&
          after.rows.length === 2 &&
          matches(
            after.rows.find((v) => v.id === x),
            updated,
          ),
        deleted.status === 204 &&
          missing.status === 404 &&
          deleted.rows.length === 1 &&
          deleted.rows[0].id === y,
      ];
      break;
    }
    case 'I8': {
      const badInput = bad({ ...a, vrijednost: String(a.vrijednost) }) && bad({ ...b, vrijednost: 85 + n });
      const errors = broken() && get(path + '/99999').status === 404;
      tests = [limits(), badInput, errors];
      break;
    }
    case 'I9': {
      const humid = datum(a.uredaj, 60 + n, a.vrijeme, '%'),
        h = post(humid, '/vlaga'),
        no = post({ ...humid, vrijednost: 105 + n }, '/vlaga'),
        all = get('/vlaga');
      tests = [
        posted,
        h.status === 201 &&
          h.rows.length === 3 &&
          matches(
            h.rows.find((r) => r.id === h.body?.id),
            humid,
          ) &&
          no.status === 400 &&
          same(no.rows, h.rows),
        all.status === 200 &&
          Array.isArray(all.body) &&
          all.body.length === 1 &&
          publicDto(all.body[0], humid),
      ];
      break;
    }
    case 'I10':
      tests = [posted, fetched, two];
      break;
    case 'I11':
      tests = [
        posted,
        forged(),
        fetched &&
          Object.keys(item.body ?? {})
            .sort()
            .join(',') === 'id,jedinica,uredaj,vrijednost,vrijeme',
      ];
      break;
    case 'I12':
      tests = [fetched, filtered(), empty()];
      break;
    case 'I13': {
      const rejected =
        bad({ ...a, vrijednost: String(a.vrijednost) }) &&
        bad({ ...a, vrijednost: 85 + n }) &&
        bad({ ...b, jedinica: 'K' }) &&
        bad({ ...b, uredaj: 'P9' });
      tests = [limits(), rejected, fetched && forged()];
      break;
    }
    default:
      tests = [two, bad({ ...a, vrijednost: 90 + n }) && broken(), fetched && filtered() && empty()];
  }
  return tests.map((pass, i) =>
    observation(
      pass,
      'Provjera ' +
        (i + 1) +
        ' · čvorovi ' +
        a.uredaj +
        ' i ' +
        b.uredaj +
        ', očitanja ' +
        a.vrijednost +
        ' i ' +
        b.vrijednost +
        ' °C. ' +
        (pass
          ? 'Uvjet je potvrđen na ponovljenom pokusu.'
          : (differences[0] ??
            'Prvi POST vratio je ' +
              ra.status +
              ' i ' +
              ra.rows.length +
              ' redaka, a GET prema id vratio je ' +
              item.status +
              '. Ponovi radnju iz kriterija.')),
    ),
  );
}
function webPair(
  id: string,
  w: Program,
  pair: Experiments,
  n: number,
  read: ReturnType<typeof webRealm>,
  annual: boolean,
): Observation {
  const { A: a, B: b } = pair;
  const ordinal = Number(id.slice(1));
  function replay(e: Extract<NonNullable<Experiments['A']>, { kind: 'web' }>) {
    const run = station(read);
    if (ordinal === 4 || ordinal === 5 || ordinal > 5) seed(run, n, ordinal !== 4, annual && ordinal!==4 ? e.model : modelSource);
    const action = run(e, ordinal === 4 ? 'migrate' : ordinal <= 5 ? 'orm' : 'request', e.request);
    const view = {
      rows: action.rows,
      devices: action.devices,
      columns: action.tables.uredaji?.columns,
      fields: action.tables.mjerenja?.columns,
      body: action.body,
      status: action.status,
    };
    return { signature: JSON.stringify(view), status: action.status ?? 200, count: action.rows.length };
  }
  function attempt(e: typeof a) {
    if (e?.kind !== 'web') return;
    try {
      return replay(e);
    } catch (err) {
      if (!(err instanceof StudentError)) throw err;
    }
  }
  const x = attempt(a),
    y = attempt(b),
    ran = Boolean(x || y);
  if (
    !x ||
    !y ||
    a?.kind !== 'web' ||
    b?.kind !== 'web' ||
    b.model !== w.model ||
    b.api !== w.api ||
    b.orm !== w.orm
  )
    return {
      ...observation(false, 'Zabilježi A i nakon zadnje izmjene ponovno zabilježi B.'),
      ran,
      varied: false,
    };
  const varied =
    a.model !== b.model ||
    (ordinal <= 5
      ? a.orm !== b.orm
      : a.api !== b.api ||
        a.request.metoda !== b.request.metoda ||
        a.request.putanja !== b.request.putanja ||
        a.request.tekst !== b.request.tekst);
  return {
    ...observation(
      varied &&
        ((x.status >= 200 && x.status < 300) || (y.status >= 200 && y.status < 300)) &&
        x.signature !== y.signature,
      'Ponovljeni pokusi A i B · status ' +
        x.status +
        ' / ' +
        y.status +
        ', broj mjerenja ' +
        x.count +
        ' / ' +
        y.count +
        '.',
    ),
    ran,
    varied,
  };
}
export function checkWeb(id: string, w: Program, pair: Experiments, n: number, annual=false): Observation[] {
  const read = webRealm();
  const tests = Number(id.slice(1)) <= 5 ? ormCheck(id, w, n, read, annual) : httpCheck(id, w, n, read);
  return [...tests, webPair(id, w, pair, n, read, annual)];
}

export function checkContinuation(w: Program, pair: Experiments, previousBytes?: string): Observation[] {
  const { A, B } = pair;
  const verdict = (first=false, post=false, retained=false, fetched=false) => [
    observation(first,first?'Dohvaćen je postojeći redak prema njegovu ID-u.':'Za A pošalji GET za ID iz početne baze.'),
    observation(post,post?'Novi broj spremljen je uz status 201.':'Za B pošalji broj metodom POST i zabilježi završni program.'),
    observation(retained,retained?'Raniji retci i ponovni dohvat su očuvani.':'Usporedi raniji zapis nakon novog upisa.'),
    observation(fetched,fetched?'Novi ID vodi do istog mjerenja.':'Provjeri sadržaj novog zapisa ponovnim GET-om.'),
  ];
  if(A?.kind!=='web' || A.request.metoda!=='GET' || !/^\/mjerenja\/[1-9]\d*$/.test(A.request.putanja) || previousBytes==='')return verdict();
  const read=webRealm(),run=station(read,previousBytes);
  let table;
  if(previousBytes===undefined){
    const starter={...reference,model:locationModel};
    run(starter,'request',request('POST','/mjerenja',datum('P1',22,1000)));
    table=run(starter,'request',request('POST','/mjerenja',datum('P2',27,2000))).tables.mjerenja;
  } else table=read('inspect',previousBytes).mjerenja;
  const rows:Row[]=table?.rows??[],id=Number(A.request.putanja.split('/').pop()),old=rows.find(r=>r.id===id);
  const fk=table?.foreignKeys.find((k:Row)=>k.table==='uredaji')?.from;
  const valueColumn=table?.columns.find((c:Row)=>String(c.type).toLowerCase()==='real')?.name;
  if(!old||!fk||!valueColumn)return verdict();
  const dtoMatches=(body:Row|undefined,row:Row)=>body!==undefined && body!==null && body.id===row.id && body.uredaj===row[fk] &&
    body.vrijednost===row[valueColumn] && body.jedinica===row.jedinica && body.vrijeme===row.vrijeme;
  const a=run(A,'request',A.request);
  const first=a.status===200 && dtoMatches(a.body,old) && same(rows,a.rows);
  if(!first || B?.kind!=='web' || B.api!==w.api || B.orm!==w.orm || B.model!==w.model ||
     B.request.metoda!=='POST' || B.request.putanja!=='/mjerenja')return verdict(first);
  let input;
  try {input=JSON.parse(B.request.tekst);}catch{return verdict(first);}
  if(!input || !Number.isFinite(input.vrijednost))return verdict(first);
  const b=run(B,'request',B.request);
  const row=b.rows.find(r=>r.id===b.body?.id && !rows.some(old=>old.id===r.id));
  const post=Boolean(b.status===201 && b.rows.length===rows.length+1 && row && dtoMatches(b.body,row) &&
    row[valueColumn]===input.vrijednost && row[fk]===input.uredaj && row.jedinica===input.jedinica && row.vrijeme===input.vrijeme);
  if(!post || !row)return verdict(first);
  const before=run(B,'request',A.request);
  const after=run(B,'request',request('GET','/mjerenja/'+row.id));
  const stable=rows.every(r=>same(r,after.rows.find(saved=>saved.id===r.id))) && same(after.rows,b.rows);
  return verdict(first,post,stable&&before.status===200&&dtoMatches(before.body,old),
    after.status===200&&dtoMatches(after.body,row)&&same(after.rows,b.rows));
}

// These exercises compare successive operations on an existing class database.
// Recreate the inputs on the server. An uploaded display, Word file or local SQLite
// snapshot never determines credit.
export function checkIotOrmPair(unit:string, w:Program, pair:Experiments, seed:number):Observation[]|undefined {
  const {A:a,B:b}=pair;
  if(!['I1.2','I3.2','I3.3','I3.4','I4.2'].includes(unit) ||
     a?.kind!=='web' || b?.kind!=='web' || !a.observation || !b.observation)return;
  const validActions=unit==='I4.2'
    ? a.observation.action==='inspect' && ['migrate','orm','inspect'].includes(b.observation.action)
    : a.observation.action==='orm' && b.observation.action==='orm';
  if(!validActions)return;
  const read=webRealm();
  const run=station(read);
  const post=(id:string,v:number,t:number)=>run(reference,'request',request('POST','/mjerenja',datum(id,v,t)));
  const finalProgram=b.model===w.model && b.api===w.api && b.orm===w.orm;
  let outcome=false, compared=false, repeated=false;
  if(unit==='I4.2'){
    const original=post('P1',21,1000);
    const plan=run(a,'inspect');
    const applied=run(b,'migrate');
    if(b.observation.action==='orm')run(b,'orm');
    const reopened=run(b,'inspect');
    const oldLocation=applied.devices.find(d=>d.id===original.devices[0].id)?.lokacija;
    outcome=typeof oldLocation==='string' && same(original.rows,reopened.rows) &&
      original.devices.every(d=>reopened.devices.some(r=>r.id===d.id && r.lokacija===oldLocation));
    repeated=plan.migration.length>0 && applied.tables.uredaji.columns.some((c:Row)=>c.name==='lokacija') && !reopened.migration.length;
    compared=repeated && reopened.devices.some(d=>!original.devices.some(old=>old.id===d.id) && typeof d.lokacija==='string' && d.lokacija!==oldLocation);
  }else if(unit==='I1.2'){
    const first=run(a,'orm'),second=run(b,'orm');
    const owners=new Set(second.rows.map(r=>r.uredaj_id));
    outcome=owners.size>=2 && second.rows.every(r=>second.devices.some(d=>d.id===r.uredaj_id));
    repeated=a.orm!==b.orm && first.rows.length>0;
    compared=repeated && outcome && second.rows.some(r=>!first.rows.some(old=>old.id===r.id));
  }else{
    post('P1',19,1000);post('P2',24,1500);post('P1',20,2000);
    if(seed%2)post('P2',23+seed/10,1800);
    const initial=post('P1',21+seed/10,2600);
    const first=run(a,'orm');
    const between=run(a,'inspect');
    const second=run(b,'orm');
    const unchanged=same(initial.rows,first.rows) && same(first.rows,between.rows) && same(between.rows,second.rows);
    const ids=(rows:Row[])=>rows.map(r=>r.id).sort((x,y)=>x-y);
    if(unit==='I3.2'){
      const owner=(values:unknown)=>{
        if(!Array.isArray(values)||!values.length || !values.every(v=>Number.isInteger(v?.id)))return '';
        const name=values[0]?.uredaj?.id;
        const expected=initial.rows.filter(r=>r.uredaj_id===name);
        return same(ids(expected),ids(values)) && values.every(r=>r?.uredaj?.id===name)?name:'';
      };
      const x=owner(first.body),y=owner(second.body);
      outcome=Boolean(x && y && x!==y);
      repeated=a.orm!==b.orm;
      compared=outcome && unchanged;
    }else{
      const matches=(q:any)=>{
        if(!q || !Array.isArray(q.raspon) || !q.raspon.every((r:any)=>Number.isInteger(r?.id)) ||
          !Number.isFinite(q.od) || !Number.isFinite(q.do) || q.od>q.do || !['P1','P2'].includes(q.uredaj))return false;
        const expected=initial.rows.filter(r=>r.uredaj_id===q.uredaj && r.vrijeme>=q.od && r.vrijeme<=q.do);
        return same(ids(q.raspon),ids(expected)) && same(q.prazan,[]);
      };
      outcome=matches(first.body) && matches(second.body) && (first.body.raspon.length>0 || second.body.raspon.length>0);
      repeated=unit==='I3.4' ? unchanged : a.orm!==b.orm;
      compared=outcome && unchanged && (unit==='I3.4' ? same(first.body,second.body) : !same(ids(first.body.raspon),ids(second.body.raspon)));
    }
  }
  return [
    observation(true,'Poslužitelj je ponovno izveo oba pokusa na projektnoj bazi.'),
    observation(outcome,outcome?'Rezultat odgovara traženim uređajima i zapisima.':'Provjeri veze, ID-ove i povratni objekt iz oba pokusa.'),
    observation(repeated && finalProgram,repeated && finalProgram?'Oba koraka potvrđena su uz završni izvor.':'Zabilježi propisana dva koraka, s konačnim programom u B.'),
    observation(compared && finalProgram,compared && finalProgram?'Usporedba ponovljenih rezultata potvrđuje ishod dvosata.':'Usporedi konkretne retke prije i poslije drugog koraka.'),
  ];
}
