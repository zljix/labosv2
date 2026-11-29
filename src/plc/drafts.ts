import { parsePlcProject, type Project } from './project';

interface Draft {
  key: string;
  revision: number;
  project: Project;
}
let database: Promise<IDBDatabase> | undefined;
function open() {
  if (!database)
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('labos-plc-r4:' + location.pathname.replace(/index\.html$/, ''), 1);
      r.onupgradeneeded = () => r.result.createObjectStore('drafts', { keyPath: 'key' });
      r.onsuccess = () => {
        r.result.onversionchange = () => {
          r.result.close();
          database = undefined;
        };
        resolve(r.result);
      };
      r.onerror = () => {
        database = undefined;
        reject(r.error);
      };
    });
  return database;
}
export async function loadDraft(key: string): Promise<Draft | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = db.transaction('drafts').objectStore('drafts').get(key);
    r.onsuccess = () => {
      try {
        const row = r.result as Draft | undefined;
        if (row) parsePlcProject(row.project);
        resolve(row);
      } catch (e) {
        reject(e);
      }
    };
    r.onerror = () => reject(r.error);
  });
}
export async function saveDraft(key: string, project: Project, expected: number): Promise<number> {
  parsePlcProject(project);
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite'),
      store = tx.objectStore('drafts'),
      get = store.get(key);
    let conflict = false;
    get.onsuccess = () => {
      if ((get.result?.revision ?? 0) !== expected) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put({ key, revision: expected + 1, project });
    };
    tx.oncomplete = () => resolve(expected + 1);
    tx.onabort = () =>
      reject(
        conflict
          ? Error('Druga kartica već je spremila ovaj rad. Izvezi svoj JSON ili ponovno učitaj spremljeni rad.')
          : (tx.error ?? Error('Lokalno spremanje je prekinuto.')),
      );
    tx.onerror = () => {};
  });
}
