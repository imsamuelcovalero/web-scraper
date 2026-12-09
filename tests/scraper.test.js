const { fixtureBrowser } = require('./helpers.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createScraperFunctions } = require('../src/scraperFunctions');

test('scrape and save awaits synchronization and saves normal fixture rows', async () => {
  const fixture = fixtureBrowser(); const rows = []; const calls = [];
  const functions = createScraperFunctions({ browserDriver: fixture.driver, sleep: async () => {}, models: () => ({
    sequelize: { sync: async (options) => { assert.equal(options, undefined); calls.push('sync'); }, close: async () => calls.push('close') },
    Laptop: { create: async (row) => { assert.deepEqual(calls, ['sync']); rows.push(row); return { id: 7 }; } },
    HddOption: { create: async (row) => rows.push(row) },
  }) });
  await functions.scrapeAndSave(); await functions.close();
  assert.deepEqual(rows, [{ title: 'Lenovo Fixture', description: 'Synthetic description', basePrice: 100 }, { size: '256GB', price: 125, laptopId: 7 }]);
  assert.equal(fixture.state.closed, 1); assert.equal(fixture.state.visited.length, 2);
});
test('navigation error closes browser and rejects to the caller', async () => {
  const fixture = fixtureBrowser({ fail: true });
  const functions = createScraperFunctions({ browserDriver: fixture.driver });
  await assert.rejects(functions.generateJSON(), /Synthetic navigation failure/); assert.equal(fixture.state.closed, 1);
});
