const net = require('node:net');
// Every test process fails closed if application code attempts a real connection.
net.Socket.prototype.connect = function forbidConnection() { throw new Error('Real network/database connections are forbidden in tests'); };
function fixtureBrowser({ fail = false, hdd = true } = {}) {
  const state = { closed: 0, visited: [] };
  let price = '$100.00';
  const button = { textContent: '256GB', click: async () => { price = '$125.00'; } };
  const page = {
    goto: async (url) => { state.visited.push(url); if (fail) throw new Error('Synthetic navigation failure'); },
    $: async () => null,
    $$eval: async (_selector, fn) => fn([{ textContent: 'Lenovo Fixture', href: 'https://fixture.invalid/laptop' }, { textContent: 'Other Fixture', href: 'https://fixture.invalid/other' }]),
    $eval: async (selector, fn) => fn({ textContent: selector === 'h4.price' ? price : selector === 'p.description' ? 'Synthetic description' : 'Lenovo Fixture' }),
    $$: async () => (hdd ? [button] : []),
    evaluate: async (fn, element) => fn(element),
  };
  return { state, driver: { launch: async (options) => {
    if (options.headless !== true) throw new Error('Expected current Puppeteer headless API');
    return { newPage: async () => page, close: async () => { state.closed += 1; } };
  } } };
}
module.exports = { fixtureBrowser };
