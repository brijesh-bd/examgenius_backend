// One-language question bank → bilingual records (en + hi in one record).
//
//   npm run migrate-bilingual                         plan only (no writes)
//   npm run migrate-bilingual -- --backup             plan + backup only
//   npm run migrate-bilingual -- --apply              backup, then convert
//   npm run migrate-bilingual -- --list-backups
//   npm run migrate-bilingual -- --restore <name>     put a backup back
//
// --apply ALWAYS takes a verified backup first (collection + JSON file in
// ./backups) and stops if the backup is incomplete. Converting is idempotent:
// it can be re-run or resumed after an interruption. Missing translations are
// filled later by the translation step (records stay usable meanwhile in the
// language they already have).
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { applyMigration, backup, listBackups, migrationPlan, restore } from '../src/services/bilingualMigration.js';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const db = await connectDb(config.mongo);
const show = (title, obj) => console.log(`\n${title}\n${JSON.stringify(obj, null, 2)}`);
try {
  console.log(`Database: ${config.mongo.db}`);
  if (has('--list-backups')) {
    show('Backups (newest first)', await listBackups(db));
  } else if (has('--restore')) {
    const name = args[args.indexOf('--restore') + 1];
    if (!name) throw new Error('Usage: --restore <backup collection name>');
    show('Restored', await restore(db, name));
  } else {
    const plan = await migrationPlan(db);
    show('Migration plan', plan);
    if (has('--backup') || has('--apply')) {
      const b = await backup(db);
      show('Backup taken (verified)', b);
      if (has('--apply')) {
        if (plan.legacy === 0) console.log('\nNothing to convert.');
        const r = await applyMigration(db, { log: (m) => process.stdout.write(`\r${m}   `) });
        show('Migration result', r);
        show('After', await migrationPlan(db));
        console.log(`\nUndo with: npm run migrate-bilingual -- --restore ${b.collection}`);
      }
    } else {
      console.log('\nDry run — nothing written. Use --backup to only back up, or --apply to back up and convert.');
    }
  }
} catch (err) {
  console.error(`\nFAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db.client?.close?.();
}
