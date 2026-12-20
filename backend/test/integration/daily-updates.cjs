// Run with TEST_DATABASE_URL pointing to an isolated, migrated test database only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');
const { drizzle } = require('drizzle-orm/node-postgres');
const { eq, inArray } = require('drizzle-orm');
const schema = require('../../dist/src/core/database/schema');
const { DailyUpdateRepository } = require('../../dist/src/modules/daily-updates/daily-update.repository');

if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL to an isolated test database');
const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });

async function run() {
  const db = drizzle(pool, { schema });
  const repo = new DailyUpdateRepository(db);
  const users = [];
  try {
    users.push(...await db.insert(schema.users).values(
      ['Employee A', 'Employee B'].map(name => ({
        name, email: randomUUID() + '@example.test', passwordHash: 'not-a-real-password',
        team: 'MOBILE', role: 'EMPLOYEE',
      }))
    ).returning());
    const [employee, other] = users;
    const orig = await repo.create({
      userId: employee.id, yesterday: 'Yesterday', today: 'Original today',
      hasBlocker: false, status: 'ACTIVE', date: '2026-12-18',
    });
    const [a, b] = await Promise.all([
      repo.updateWithVersion(orig.id, orig, { today: 'New PC value' }, employee.id),
      repo.updateWithVersion(orig.id, orig, { hasBlocker: true, blockers: 'Phone blocker' }, employee.id),
    ]);
    assert.equal([a, b].filter(Boolean).length, 1);
    const actual = await repo.findById(orig.id);
    assert.equal(actual.revision, 1);
    if (a) assert.equal(actual.today, 'New PC value');
    if (b) assert.equal(actual.blockers, 'Phone blocker');
    const versions = await repo.findVersions(orig.id);
    assert.equal(versions.length, 1);
    assert.equal(versions[0].data.today, 'Original today');
    assert.equal((await repo.findAll(0, 100, { userId: employee.id })).length, 1);
    assert.equal((await repo.findAll(0, 100, { userId: other.id })).length, 0);
    assert.equal((await repo.findVersionsByUpdateIds([orig.id], other.id)).length, 0);
    assert.equal((await repo.findVersionsByUpdateIds([orig.id], employee.id)).length, 1);
    const data = { userId: other.id, yesterday: 'Yesterday', today: 'Today', date: '2026-12-18' };
    const results = await Promise.allSettled([repo.create(data), repo.create(data)]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.match(results.find(r => r.status === 'rejected').reason.message, /Already submitted/);
    console.log('PASS: single winning transaction, one history revision, employee isolation, duplicate creation rejected');
  } finally {
    const userIds = users.map(user => user.id);
    if (userIds.length) {
      const updates = await db.select({ id: schema.dailyUpdates.id }).from(schema.dailyUpdates)
        .where(inArray(schema.dailyUpdates.userId, userIds));
      if (updates.length) await db.delete(schema.updateVersions).where(inArray(schema.updateVersions.updateId, updates.map(u => u.id)));
      await db.delete(schema.dailyUpdates).where(inArray(schema.dailyUpdates.userId, userIds));
      for (const id of userIds) await db.delete(schema.users).where(eq(schema.users.id, id));
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => pool.end());
