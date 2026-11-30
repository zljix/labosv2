import 'reflect-metadata';
import { DataSource, EntitySchema } from 'typeorm/browser';
import initSqlJs from 'sql.js/dist/sql-asm.js';
import { transform } from 'sucrase';

const sql = initSqlJs();
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
function compile(source, parameters) {
  const { code } = transform(source, { transforms: ['typescript'], disableESTransforms: true });
  return new AsyncFunction(...parameters, '"use strict";\n' + code);
}

export async function executeWeb(job) {
  const schemas = await compile(job.model, ['EntitySchema'])(EntitySchema);
  const driver = await sql;
  const db = new DataSource({
    type: 'sqljs',
    driver,
    database: job.bytes,
    entities: schemas,
    synchronize: false,
    logging: false,
  });
  await db.initialize();
  try {
    if (!job.bytes) {
      await db.synchronize();
      await db.getRepository('Uredaj').save([
        { id: 'P1', naziv: 'Plastenik' },
        { id: 'P2', naziv: 'Učionica' },
      ]);
    }
    const preview = await db.driver.createSchemaBuilder().log();
    const migration = preview.upQueries.map((q) => q.query);
    if (job.mode === 'migrate') await db.synchronize();
    if (migration.length && ['request', 'orm'].includes(job.mode))
      throw Error('Model je izmijenjen. Pregledaj i primijeni migraciju prije pokusa.');
    let response;
    if (job.mode === 'request') {
      const handler = await compile(job.api, [])();
      response = await handler(job.request, db);
      if (!Number.isInteger(response?.status) || response.status < 100 || response.status > 599)
        throw Error('Funkcija obradi mora vratiti objekt s HTTP statusom.');
    }
    if (job.mode === 'orm') response = { status: 200, tijelo: await compile(job.orm, ['baza'])(db) };
    const tables = {};
    for (const meta of db.entityMetadatas) {
      const name = meta.tableName.replaceAll('"', '""');
      tables[meta.tableName] = {
        columns: await db.query('PRAGMA table_info("' + name + '")'),
        foreignKeys: await db.query('PRAGMA foreign_key_list("' + name + '")'),
        rows: await db.query('SELECT * FROM "' + name + '" LIMIT 250'),
      };
    }
    const bytes = db.driver.export();
    if (bytes.length > 1024 * 1024)
      throw Error('Baza pokusa premašuje 1 MiB. Izvezi trenutni rad prije novog unosa.');
    return { bytes, tables, migration, response };
  } finally {
    await db.destroy();
  }
}
