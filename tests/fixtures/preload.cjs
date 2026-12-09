const { fixtureBrowser } = require('../helpers.cjs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
function mock(relative, exports) {
  const id = require.resolve(relative, { paths: [root] });
  require.cache[id] = { id, filename: id, loaded: true, exports };
}
mock('mysql2/promise', { ...require('mysql2/promise'), createConnection: async () => ({ query: async () => {}, end: async () => {} }) });
mock(path.join(root, 'src/database/config/database.js'), { sync: async () => {}, close: async () => {} });
mock(path.join(root, 'src/database/models/Laptop.js'), { count: async () => 1, findAll: async () => [{ title: 'Fixture', description: 'Synthetic', basePrice: '100.00', hddOptions: [] }], create: async () => ({ id: 7 }) });
mock(path.join(root, 'src/database/models/HddOption.js'), { create: async () => ({}) });
mock('puppeteer', fixtureBrowser({ hdd: false }).driver);
