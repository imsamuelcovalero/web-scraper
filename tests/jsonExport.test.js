const { fixtureBrowser } = require('./helpers.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createScraperFunctions } = require('../src/scraperFunctions');

test('JSON without database writes normal browser fixture data', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'scraper-json-'));
  try {
    const fixture = fixtureBrowser();
    await createScraperFunctions({ browserDriver: fixture.driver, sleep: async () => {}, outputDirectory: directory, models: () => { throw new Error('Database must stay unloaded'); } }).generateJSON();
    const data = JSON.parse(await fs.readFile(path.join(directory, 'lenovo-laptops.json'), 'utf8'));
    assert.deepEqual(data, [{ title: 'Lenovo Fixture', description: 'Synthetic description', basePrice: '$100.00', hddOptions: [{ size: '256GB', price: '$125.00' }] }]);
    assert.equal(fixture.state.closed, 1);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
test('database JSON preserves export shape using mocked models', async () => {
  const writes = [];
  const functions = createScraperFunctions({ models: () => ({ Laptop: { count: async () => 1, findAll: async () => [{ title: 'Fixture', description: 'Synthetic', basePrice: '100.00', hddOptions: [{ size: '256GB', price: '125.00' }] }] }, HddOption: {} }), writeFile: async (_name, data) => writes.push(JSON.parse(data)) });
  await functions.exportMySQLtoJSON(); assert.equal(writes[0][0].hddOptions[0].price, '$125.00');
});
test('empty database export reports failure instead of silently succeeding', async () => {
  await assert.rejects(createScraperFunctions({ models: () => ({ Laptop: { count: async () => 0 } }) }).exportMySQLtoJSON(), /Nenhum dado/);
});
