// Make an EXISTING account the Super Admin (idempotent; never creates an
// account, never reads or prints the password).
//
//   SUPER_ADMIN_IDENTIFIER=<your email or mobile> npm run provision-super-admin
//   npm run provision-super-admin -- <email|mobile>
//
// Uses the same MONGODB_URI / MONGODB_DB as the server (.env). Every change is
// written to the admin_audit collection.
import { config } from '../src/config.js';
import { connectDb } from '../src/db.js';
import { provisionSuperAdmin } from '../src/services/adminAccess.js';

const identifier = process.argv[2] ?? process.env.SUPER_ADMIN_IDENTIFIER;
if (!identifier) {
  console.error('Usage: SUPER_ADMIN_IDENTIFIER=<email|mobile> npm run provision-super-admin');
  process.exit(1);
}

const db = await connectDb(config.mongo);
try {
  const r = await provisionSuperAdmin(db, identifier, { actor: 'cli:provision-super-admin' });
  if (r.status === 'not_found') {
    console.error('No account matches that email/mobile. Register in the app first, then run this again.');
    process.exitCode = 1;
  } else if (r.status === 'unchanged') {
    console.log(`${r.user.name} is already Super Admin. Nothing changed.`);
  } else {
    console.log(`${r.user.name} is now Super Admin. Log out and log in again in the app.`);
  }
} finally {
  await db.client.close();
}
