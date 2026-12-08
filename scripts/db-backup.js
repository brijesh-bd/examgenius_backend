// Full database backup / restore without the MongoDB tools (mongodump
// equivalent): every collection as Extended JSON (types kept exactly: dates,
// ids, numbers) plus its index definitions, verified by count.
//
//   npm run db-backup                       → backups/db-<db>-<stamp>/
//   npm run db-backup -- --restore <dir>    → drops each collection in the
//                                             backup and reloads it (same db)
import fs from 'node:fs';
import path from 'node:path';
import { BSON } from 'mongodb';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';

const { EJSON } = BSON;

const args = process.argv.slice(2);
const { client, db } = await connectDb(config.mongo);
try {
  if (args.includes('--restore')) {
    const dir = path.resolve(args[args.indexOf('--restore') + 1] ?? '');
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    if (manifest.db !== config.mongo.db) throw new Error(`Backup is of "${manifest.db}", connected to "${config.mongo.db}"`);
    for (const { name, count, indexes } of manifest.collections) {
      const docs = EJSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'), { relaxed: false });
      await db.collection(name).drop().catch(() => {});
      if (docs.length) await db.collection(name).insertMany(docs, { ordered: true });
      for (const { key, name: iname, v: _v, ns: _ns, ...opts } of indexes) {
        if (iname !== '_id_') await db.collection(name).createIndex(key, { name: iname, ...opts });
      }
      const n = await db.collection(name).countDocuments({});
      if (n !== count) throw new Error(`${name}: restored ${n} of ${count}`);
      console.log(`restored ${name}: ${n}`);
    }
  } else {
    const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
    const dir = path.resolve('backups', `db-${config.mongo.db}-${stamp}`);
    fs.mkdirSync(dir, { recursive: true });
    const collections = [];
    for (const { name, type } of await db.listCollections().toArray()) {
      if (type !== 'collection') continue;
      const docs = await db.collection(name).find({}).toArray();
      fs.writeFileSync(path.join(dir, `${name}.json`), EJSON.stringify(docs, { relaxed: false }));
      const count = await db.collection(name).countDocuments({});
      if (count !== docs.length) throw new Error(`${name}: wrote ${docs.length}, collection has ${count}`);
      collections.push({ name, count, indexes: await db.collection(name).indexes() });
    }
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ db: config.mongo.db, at: new Date(), collections }, null, 2));
    console.log(`Backup: ${dir}`);
    console.log(`${collections.length} collections, ${collections.reduce((a, c) => a + c.count, 0)} documents`);
    for (const c of collections.filter((c) => c.count)) console.log(`  ${c.name}: ${c.count}`);
  }
} catch (err) {
  console.error(`FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.close();
}
