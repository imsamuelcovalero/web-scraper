require('./helpers.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { main } = require('../script');
const root = path.resolve(__dirname, '..');

test('interactive cancellation never loads database or scraper', async () => {
  await main({ argv: [], prompt: async () => ({ action: '6' }), loadFunctions: () => { throw new Error('Must not load'); }, createDatabase: () => { throw new Error('Must not connect'); } });
});
test('invalid command fails before loading dependencies', async () => {
  await assert.rejects(main({ argv: ['--action', 'invalid'], loadFunctions: () => { throw new Error('Must not load'); } }), /Uso:/);
});
test('all npm start actions complete with network-blocking preloaded fixtures', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'scraper-cli-'));
  const outputs = ['lenovo-laptops.json', 'lenovo_laptops.sql'].map((name) => path.join(directory, name));
  try {
    // Run the unchanged npm start command in a disposable working directory.
    await fs.copyFile(path.join(root, 'package.json'), path.join(directory, 'package.json'));
    await fs.symlink(path.join(root, 'script.js'), path.join(directory, 'script.js'));
    await fs.writeFile(path.join(directory, 'mysqldump'), `#!${process.execPath}\nprocess.stdout.write('-- Synthetic SQL CLI fixture\\nCREATE TABLE fixture (id INT);\\n');\n`, { mode: 0o700 });
    for (const action of ['1', '2', '3', '4', '5', '6']) {
      const child = spawnSync('npm', ['start', '--', '--action', action], {
        cwd: directory,
        env: { ...process.env, PATH: `${directory}${path.delimiter}${process.env.PATH}`, NODE_OPTIONS: `--require=${path.join(__dirname, 'fixtures/preload.cjs')}`, MYSQL_HOST: 'fixture.invalid', MYSQL_DB: 'fixture-db', MYSQL_USER: 'synthetic', MYSQL_PASSWORD: 'synthetic', MYSQL_PORT: '3307' },
        encoding: 'utf8', timeout: 15000,
      });
      assert.equal(child.status, 0, `action ${action}: ${child.stderr}\n${child.stdout}`);
    }
    assert.match(await fs.readFile(outputs[1], 'utf8'), /Synthetic SQL CLI fixture/);
    assert.equal(JSON.parse(await fs.readFile(outputs[0], 'utf8'))[0].title, 'Lenovo Fixture');
  } finally {
    await Promise.all(outputs.map((file) => fs.rm(file, { force: true })));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
