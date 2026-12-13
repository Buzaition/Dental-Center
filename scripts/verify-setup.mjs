import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openDatabase, verifyDatabase } from '../packages/database/dist/index.js';

using folder = mkdtempDisposableSync(join(tmpdir(), 'dental-setup-check-'));
const path = join(folder.path, 'demo with spaces.sqlite');
const config = { mode: 'sqlite', path };
const env = {
  ...process.env,
  APP_ENV: 'test',
  DATABASE_MODE: 'sqlite',
  DATABASE_URL: pathToFileURL(path).href,
  DEMO_MODE: 'true',
};
const suppliedPasswords = Object.fromEntries(
  ['DEMO_ADMIN_PASSWORD', 'DEMO_RECEPTION_PASSWORD', 'DEMO_RECEPTION_2_PASSWORD']
    .map((key) => [key, randomBytes(24).toString('base64url')]),
);
const setup = (override) => execFileSync(process.execPath, ['packages/database/dist/cli.js', 'setup'], {
  env: { ...env, ...override }, stdio: 'inherit',
});

setup(suppliedPasswords);
const first = await openDatabase(config);
try {
  await verifyDatabase(first);
  assert.equal(await first.clinic.count(), 6);
  assert.equal(await first.user.count(), 3);
  await first.setting.update({ where: { key: 'lateGraceMin' }, data: { value: 19 } });
} finally {
  await first.$disconnect();
}

setup(Object.fromEntries(Object.keys(suppliedPasswords).map((key) => [key, ''])));
const restarted = await openDatabase(config);
try {
  assert.equal((await restarted.setting.findUniqueOrThrow({ where: { key: 'lateGraceMin' } })).value, 19);
  assert.equal(await restarted.appointment.count(), 180);
  assert.equal(await restarted.auditLog.count({ where: { action: 'DEMO_SEED' } }), 1);
  const [migration] = await restarted.$queryRaw`SELECT id, length(checksum) AS length FROM schema_migrations`;
  assert.equal(migration.id, '20261213000100_phase_one_foundation');
  assert.equal(migration.length, 64n);
  console.log('PASS: fresh file migration, synthetic seed and existing edit preserved after repeat setup and restart.');
} finally {
  await restarted.$disconnect();
}
