import 'fast-text-encoding';
import { URL, URLSearchParams } from 'whatwg-url';
import { Buffer } from 'buffer';
import initSqlJs from 'sql.js/dist/sql-asm.js';
import { executeWeb } from '../../src/grade4/web-engine.js';

Object.assign(globalThis, { URL, URLSearchParams });
const sql = initSqlJs();
export async function execute(job) {
  const result = await executeWeb({
    ...job,
    bytes: job.bytes ? Buffer.from(job.bytes, 'base64') : undefined,
  });
  return {
    bytes: Buffer.from(result.bytes).toString('base64'),
    response: result.response,
    migration: result.migration,
  };
}

// This export runs in a separate, clean realm that receives only the SQLite file.
export async function inspect(encoded) {
  const { Database } = await sql;
  const db = new Database(Buffer.from(encoded, 'base64'));
  try {
    const rows = (statement) => {
      const result = db.exec(statement)[0];
      return result
        ? result.values.map((row) => Object.fromEntries(result.columns.map((key, i) => [key, row[i]])))
        : [];
    };
    const tables = {};
    for (const name of ['uredaji', 'mjerenja']) {
      if (!rows("SELECT name FROM sqlite_master WHERE type='table' AND name='" + name + "'").length) continue;
      tables[name] = {
        columns: rows('PRAGMA table_info(' + name + ')'),
        foreignKeys: rows('PRAGMA foreign_key_list(' + name + ')'),
        rows: rows('SELECT * FROM ' + name + ' ORDER BY id LIMIT 251'),
      };
    }
    const first = tables.mjerenja?.rows[0];
    const fk = tables.mjerenja?.foreignKeys.find((k) => k.table === 'uredaji' && k.to === 'id');
    if (first && fk && rows("SELECT id FROM uredaji WHERE id='__bez_uredaja__'").length === 0) {
      db.run('PRAGMA foreign_keys=ON');
      db.run('BEGIN');
      try {
        db.run('UPDATE mjerenja SET "' + fk.from.replaceAll('"', '""') + '"=? WHERE id=?', [
          '__bez_uredaja__',
          first.id,
        ]);
      } catch (e) {
        tables.mjerenja.rejectsMissingDevice = /foreign key constraint/i.test(String(e.message));
      } finally {
        db.run('ROLLBACK');
      }
    }
    return tables;
  } finally {
    db.close();
  }
}
