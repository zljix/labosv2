import { apiSource, modelSource } from './web-source';
import type { Check, Draft, RequestData, TableView, WebResponse } from './drafts';
import { inSandbox } from './sandbox';
export interface WebResult {
  bytes: Uint8Array;
  counts?: Record<string,{before:number;after:number}>;
  tables: Record<string, TableView>;
  migration: string[];
  response?: WebResponse;
}
export type WebMode = 'inspect' | 'request' | 'orm' | 'migrate';
export const compileProgram = async (d: Draft, mode: WebMode, request = d.request) => {
  const { default: runner } = await import('virtual:labos-grade4-runtime');
  return inSandbox<WebResult>(runner, {
    model: d.model,
    api: d.api,
    orm: d.orm,
    bytes: d.bytes,
    mode,
    request,
  });
};
const req = (metoda: string, putanja: string, body?: unknown): RequestData => ({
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
export async function checkApi(d: Draft): Promise<Check[]> {
  const { default: runner } = await import('virtual:labos-grade4-runtime');
  const a = datum('P1', 22.75, 1000),
    b = datum('P2', 27, 3000);
  const asks = [
    req('POST', '/mjerenja', a),
    req('POST', '/mjerenja', b),
    req('GET', '/mjerenja/1'),
    req('POST', '/mjerenja', { ...a, vrijednost: '22.75' }),
    req('POST', '/mjerenja', { ...a, vrijednost: 95 }),
    req('GET', '/mjerenja?uredaj=P1&od=999&do=1001'),
    req('GET', '/mjerenja?od=4000'),
    req('PUT', '/mjerenja/1', { ...a, vrijednost: 26 }),
    req('DELETE', '/mjerenja/1'),
    req('GET', '/mjerenja/1'),
    req('POST', '/mjerenja', { ...a, jedinica: 'K' }),
    req('POST', '/mjerenja', { ...a, uredaj: 'P9' }),
    { metoda: 'POST', putanja: '/mjerenja', tekst: '{' },
    req('POST', '/mjerenja', { ...a, id: 177, biljeska: 'ulaz' }),
    req('POST', '/vlaga', datum('P1', 65, 5000, '%')),
    req('POST', '/vlaga', datum('P1', 110, 6000, '%')),
    req('GET', '/vlaga'),
  ];
  const ordinal = Number(d.unit.slice(1));
  if (ordinal <= 5) {
    const actions =
      ordinal === 4
        ? [
            { mode: 'request', model: modelSource, api: apiSource, request: asks[0] },
            { mode: 'inspect' },
            { mode: 'migrate' },
            { mode: 'inspect' },
          ]
        : ordinal === 5
          ? [
              { mode: 'request', api: apiSource, request: asks[0] },
              { mode: 'request', api: apiSource, request: asks[1] },
              { mode: 'orm' },
              { mode: 'inspect' },
            ]
          : [{ mode: 'orm' }, { mode: 'inspect' }];
    const res = await inSandbox<WebResult[]>(runner, { model: d.model, api: d.api, orm: d.orm, actions });
    const tables = res.at(-1)!.tables,
      devices = tables.uredaji,
      rows = tables.mjerenja;
    const checks: Check[] = [];
    const add = (label: string, actual: unknown, expected: unknown) =>
      checks.push(observe(label, actual, expected));
    add('Mapiranje uređaja i mjerenja', Boolean(devices && rows), true);
    add(
      'Mjerenje pripada uređaju',
      rows?.foreignKeys.some((k) => k.table === 'uredaji' && k.to === 'id'),
      true,
    );
    add(
      'Isti retci nakon zatvaranja i ponovnog otvaranja',
      JSON.stringify(res.at(-2)!.tables) === JSON.stringify(tables),
      true,
    );
    if (ordinal === 1) {
      add('Tri različita uređaja u učeničkom pokusu', (devices?.rows.length ?? 0) >= 3, true);
      add(
        'Spremljena mjerenja povezana s dvama uređajima',
        new Set(rows?.rows.map((r) => r.uredaj_id)).size >= 2,
        true,
      );
    }
    if (ordinal === 2)
      add(
        'Izričito imenuj stupac za svojstvo vrijednost',
        Boolean(rows) && !rows.columns.some((c) => c.name === 'vrijednost'),
        true,
      );
    if (ordinal === 3)
      add(
        'Sačuvana barem tri mjerenja dvaju uređaja',
        rows?.rows.length >= 3 && new Set(rows?.rows.map((r) => r.uredaj_id)).size >= 2,
        true,
      );
    if (ordinal === 4) {
      add('Najava promjene sheme prije primjene', res[1].migration.length > 0, true);
      add(
        'Novi stupac lokacija',
        devices?.columns.some((c) => c.name === 'lokacija'),
        true,
      );
      add('Migracija čuva ranije mjerenje', rows?.rows, res[0].tables.mjerenja.rows);
    }
    if (ordinal === 5) {
      const before = res[1].tables.mjerenja.rows,
        after = rows?.rows ?? [];
      const sameIds =
        after.length === before.length &&
        after.every((row, i) => row.id === before[i].id && row.uredaj_id === before[i].uredaj_id);
      const changed = after.filter((row, i) => JSON.stringify(row) !== JSON.stringify(before[i]));
      add(
        'Izmjena jednog postojećeg mjerenja uz očuvane identifikatore',
        sameIds &&
          changed.length === 1 &&
          changed[0].vrijednost !== before.find((r) => r.id === changed[0].id)?.vrijednost,
        true,
      );
    }
    return checks;
  }
  const r = await inSandbox<WebResult[]>(
    runner,
    {
      model: d.model,
      api: d.api,
      orm: d.orm,
      actions: asks.slice(0, ordinal === 9 ? 17 : 14).map((request) => ({ mode: 'request', request })),
    },
    25000,
  );
  const status = (i: number) => r[i].response?.status,
    body = (i: number) => r[i].response?.tijelo,
    count = (i: number) => r[i].tables.mjerenja?.rows.length;
  const checks = [
    observe('POST pohranjuje jedan zapis', [status(0), count(0)], [201, 1]),
    observe(
      'GET čita zapis nakon ponovnog otvaranja baze',
      [status(2), body(2)?.vrijednost],
      [200, a.vrijednost],
    ),
  ];
  if ([6, 8, 13, 14].includes(ordinal))
    checks.push(observe('Pogrešan tip i neispravan JSON', [status(3), status(12)], [400, 400]));
  if ([7, 8].includes(ordinal))
    checks.push(
      observe(
        'Izmjena, brisanje i nedostupan zapis',
        [status(7), body(7)?.vrijednost, status(8), status(9)],
        [200, 26, 204, 404],
      ),
    );
  if ([8, 13, 14].includes(ordinal))
    checks.push(observe('Izvan raspona bez dodatnog retka', [status(4), count(4)], [400, 2]));
  if ([11, 13, 14].includes(ordinal))
    checks.push(
      observe(
        'Ulazni ID i bilješka ostaju pod nadzorom poslužitelja',
        body(13)?.id !== 177 && body(13)?.id > 0 && r[13].tables.mjerenja.rows.at(-1)?.biljeska === 'servis',
        true,
      ),
    );
  if (ordinal === 11)
    checks.push(
      observe(
        'Javni DTO sadrži uređaj i izostavlja internu bilješku',
        [body(2)?.uredaj, Object.hasOwn(body(2) ?? {}, 'biljeska')],
        ['P1', false],
      ),
    );
  if ([12, 14].includes(ordinal))
    checks.push(
      observe(
        'Filtar uređaja i vremena te prazan raspon',
        [body(5)?.length, body(5)?.[0]?.uredaj, body(6)?.length],
        [1, 'P1', 0],
      ),
    );
  if (ordinal === 13)
    checks.push(observe('Nepoznata jedinica i uređaj', [status(10), status(11)], [400, 400]));
  if (ordinal === 9)
    checks.push(
      observe(
        'Posebna ruta za vlažnost',
        [status(14), status(15), body(16)?.length, body(16)?.[0]?.vrijednost],
        [201, 400, 1, 65],
      ),
    );
  return checks;
}
function observe(label: string, actual: unknown, expected: unknown): Check {
  return {
    label,
    pass: JSON.stringify(actual) === JSON.stringify(expected),
    actual: JSON.stringify(actual) ?? '—',
    expected: JSON.stringify(expected),
  };
}
