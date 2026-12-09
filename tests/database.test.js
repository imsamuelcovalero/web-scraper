require('./helpers.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const createDatabase = require('../createDatabase');
const Sequelize = require('sequelize');

test('database creation uses configured name, port and closes the connection', async () => {
  const seen = [];
  await createDatabase({ env: { MYSQL_HOST: 'fixture.invalid', MYSQL_USER: 'synthetic', MYSQL_PASSWORD: 'synthetic', MYSQL_DB: 'fixture-db', MYSQL_PORT: '3307' }, driver: { createConnection: async (config) => {
    assert.equal(config.port, 3307); assert.equal(config.host, 'fixture.invalid');
    return { query: async (sql) => seen.push(sql), end: async () => seen.push('closed') };
  } } });
  assert.deepEqual(seen, ['CREATE DATABASE IF NOT EXISTS `fixture-db`', 'closed']);
});
test('database creation closes on normal query failure', async () => {
  let closed = false;
  await assert.rejects(createDatabase({ env: {}, driver: { createConnection: async () => ({ query: async () => { throw new Error('Synthetic SQL failure'); }, end: async () => { closed = true; } }) } }), /Synthetic SQL failure/);
  assert.equal(closed, true);
});
test('actual Sequelize and UUID override generate v1/v4 defaults without a database', async () => {
  const db = new Sequelize('fixture', 'synthetic', 'synthetic', { dialect: 'mysql', logging: false });
  try {
    for (const type of [Sequelize.UUIDV1, Sequelize.UUIDV4]) {
      const Model = db.define(`fixture${type.key}`, { id: { type: Sequelize.UUID, defaultValue: type, primaryKey: true } });
      const record = Model.build({}); await record.validate();
      assert.match(record.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[14][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    }
  } finally { await db.close(); }
});
