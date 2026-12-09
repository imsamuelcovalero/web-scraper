require('./helpers.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { EventEmitter } = require('node:events');
const { dumpDatabase } = require('../src/sqlExport');

test('native SQL export uses private config, configured database and atomic output', async () => {
  const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'scraper-sql-')); const output = path.join(directory, 'fixture.sql'); let config;
  try {
    await dumpDatabase({ output, env: { MYSQL_HOST: 'fixture.invalid', MYSQL_USER: 'synthetic', MYSQL_PASSWORD: 'synthetic-password', MYSQL_DB: 'fixture-db', MYSQL_PORT: '3307' }, spawnImpl: (binary, args, options) => {
      assert.equal(binary, 'mysqldump'); assert.equal(options.shell, false); assert.equal(args.includes('synthetic-password'), false);
      assert.deepEqual(args.slice(-3), ['--databases', '--', 'fixture-db']);
      config = args[0].slice('--defaults-file='.length);
      assert.equal(fs.statSync(config).mode & 0o777, 0o600); assert.match(fs.readFileSync(config, 'utf8'), /port=3307/);
      assert.equal(options.env.MYSQL_PWD, undefined);
      fs.writeSync(options.stdio[1], '-- Synthetic SQL fixture\nCREATE TABLE fixture (id INT);\n');
      const child = new EventEmitter(); queueMicrotask(() => child.emit('close', 0)); return child;
    } });
    assert.match(await fsp.readFile(output, 'utf8'), /CREATE TABLE fixture/); assert.equal(fs.existsSync(config), false);
  } finally { await fsp.rm(directory, { recursive: true, force: true }); }
});
test('failed native dump preserves existing output and cleans temporary credentials', async () => {
  const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'scraper-sql-')); const output = path.join(directory, 'fixture.sql'); let config;
  try {
    await fsp.writeFile(output, 'previous fixture');
    await assert.rejects(dumpDatabase({ output, env: {}, spawnImpl: (_binary, args) => { config = args[0].slice('--defaults-file='.length); const child = new EventEmitter(); queueMicrotask(() => child.emit('close', 2)); return child; } }), /código 2/);
    assert.equal(await fsp.readFile(output, 'utf8'), 'previous fixture'); assert.equal(fs.existsSync(config), false);
    assert.deepEqual(await fsp.readdir(directory), ['fixture.sql']);
  } finally { await fsp.rm(directory, { recursive: true, force: true }); }
});
test('missing mysqldump reports an actionable error and cleans up', async () => {
  const directory = await fsp.mkdtemp(path.join(os.tmpdir(), 'scraper-sql-'));
  try {
    await assert.rejects(dumpDatabase({ output: path.join(directory, 'fixture.sql'), env: {}, spawnImpl: () => { const child = new EventEmitter(); queueMicrotask(() => child.emit('error', Object.assign(new Error('Synthetic missing executable'), { code: 'ENOENT' }))); return child; } }), /Instale o cliente MySQL/);
    assert.deepEqual(await fsp.readdir(directory), []);
  } finally { await fsp.rm(directory, { recursive: true, force: true }); }
});
