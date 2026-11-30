// Backup / rollback of the syllabus collections (no mongodump needed).
//   npm run syllabus-backup                        → backups/syllabus-<timestamp>/<collection>.json
//   npm run syllabus-backup -- --restore <dir>     → restores that snapshot
// Restore only touches syllabus_nodes and syllabus_exam_nodes: every doc in the
// snapshot is put back as it was, and docs created after it are set
// isActive:false (never deleted). User data (notes, progress, library) is never read or written.
import fs from 'node:fs';
import path from 'node:path';

import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';

const COLLECTIONS = ['syllabus_nodes', 'syllabus_exam_nodes', 'syllabus_node_history', 'syllabus_sync_log'];
const RESTORABLE = ['syllabus_nodes', 'syllabus_exam_nodes'];

const db = await connectDb(config.mongo);
try {
  const i = process.argv.indexOf('--restore');
  if (i === -1) {
    const dir = path.resolve('backups', `syllabus-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    fs.mkdirSync(dir, { recursive: true });
    for (const name of COLLECTIONS) {
      const docs = await db.db.collection(name).find({}).toArray();
      fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(docs));
      console.log(`${name}: ${docs.length} docs`);
    }
    console.log(`Backup: ${dir}`);
  } else {
    const dir = path.resolve(process.argv[i + 1] ?? '');
    for (const name of RESTORABLE) {
      const file = path.join(dir, `${name}.json`);
      if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
      const docs = JSON.parse(fs.readFileSync(file, 'utf8')).map((d) => ({
        ...d,
        createdAt: d.createdAt && new Date(d.createdAt),
        updatedAt: d.updatedAt && new Date(d.updatedAt),
      }));
      const ids = new Set(docs.map((d) => d._id));
      const col = db.db.collection(name);
      const ops = docs.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } }));
      for (const d of await col.find({ isActive: true }, { projection: { _id: 1 } }).toArray()) {
        if (!ids.has(d._id)) ops.push({ updateOne: { filter: { _id: d._id }, update: { $set: { isActive: false, updatedAt: new Date() } } } });
      }
      if (ops.length) await col.bulkWrite(ops, { ordered: false });
      console.log(`${name}: restored ${docs.length}, deactivated ${ops.length - docs.length}`);
    }
  }
} finally {
  await db.client.close();
}
