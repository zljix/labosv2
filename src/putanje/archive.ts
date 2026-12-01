import { zipSync, strToU8 } from 'fflate';

type Stored = { scope: string; name: string; at: string; bytes: Uint8Array };
let connection: Promise<IDBDatabase> | undefined;
function db() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('labos-putanje-verzije:' + location.pathname.replace(/index\.html$/, ''), 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        d.createObjectStore('starts').createIndex('scope', 'scope');
        d.createObjectStore('submissions', { autoIncrement: true }).createIndex('scope', 'scope');
      };
      req.onsuccess = () => {
        const d = req.result;
        d.onversionchange = () => {
          d.close();
          connection = undefined;
        };
        resolve(d);
      };
      req.onerror = () => {
        connection = undefined;
        reject(req.error);
      };
    });
  return connection;
}
export async function keepStart(scope: string, name: string, bytes: Uint8Array) {
  const d = await db();
  return new Promise<void>((resolve, reject) => {
    const tx = d.transaction('starts', 'readwrite'),
      s = tx.objectStore('starts'),
      key = [scope, name],
      get = s.getKey(key);
    get.onsuccess = () => {
      if (get.result === undefined) s.add({ scope, name, at: new Date().toISOString(), bytes }, key);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error('Početna inačica nije spremljena.'));
  });
}
export async function ensureStart(scope: string, name: string, make: () => Promise<Uint8Array>) {
  const d = await db();
  const exists = await new Promise<boolean>((resolve, reject) => {
    const q = d.transaction('starts').objectStore('starts').getKey([scope, name]);
    q.onsuccess = () => resolve(q.result !== undefined);
    q.onerror = () => reject(q.error);
  });
  if (!exists) await keepStart(scope, name, await make());
}
export async function versions(scope: string) {
  const d = await db();
  return new Promise<{ key: number; at: string }[]>((resolve, reject) => {
    const tx = d.transaction('submissions'),
      req = tx.objectStore('submissions').index('scope').openCursor(scope, 'prev');
    const rows: { key: number; at: string }[] = [];
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return resolve(rows);
      rows.push({ key: Number(c.primaryKey), at: c.value.at });
      c.continue();
    };
    req.onerror = () => reject(req.error);
  });
}
export async function seal(
  scope: string,
  files: Record<string, Uint8Array>,
  expected: string[],
  title: string,
  aliases: Record<string, string> = {},
) {
  const d = await db();
  const starts = await new Promise<Stored[]>((resolve, reject) => {
    const q = d.transaction('starts').objectStore('starts').index('scope').getAll(scope);
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
  if (
    !expected.length ||
    expected.some((n) => !files[n] || !starts.some((r) => r.name === (aliases[n] ?? n)))
  )
    throw Error('Otvori sve dijelove dvosata i spremi njihove početne projekte prije pripreme predaje.');
  const at = new Date().toISOString();
  const entries: Record<string, Uint8Array> = {
    'podaci.json': strToU8(JSON.stringify({ scope, title, at }, null, 2)),
  };
  for (const n of expected) entries['pocetno/' + n] = starts.find((r) => r.name === (aliases[n] ?? n))!.bytes;
  for (const [n, b] of Object.entries(files)) entries['predaja/' + n] = b;
  const bytes = zipSync(entries, { level: 3 });
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction('submissions', 'readwrite');
    tx.objectStore('submissions').add({ scope, at, bytes });
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export async function savedVersion(scope: string, key: number) {
  const d = await db();
  return new Promise<Uint8Array>((resolve, reject) => {
    const q = d.transaction('submissions').objectStore('submissions').get(key);
    q.onsuccess = () =>
      q.result?.scope === scope ? resolve(q.result.bytes) : reject(Error('Inačica ne pripada ovom dvosatu.'));
    q.onerror = () => reject(q.error);
  });
}
