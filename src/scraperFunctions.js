require('dotenv').config();
const fs = require('node:fs/promises');
const path = require('node:path');
const { dumpDatabase } = require('./sqlExport');
const url = 'https://webscraper.io/test-sites/e-commerce/allinone/computers/laptops';

function createScraperFunctions({
  browserDriver,
  models = () => ({ sequelize: require('./database/config/database'), Laptop: require('./database/models/Laptop'), HddOption: require('./database/models/HddOption') }),
  writeFile = fs.writeFile,
  outputDirectory = process.cwd(),
  sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }),
  dump = dumpDatabase,
} = {}) {
  let loadedModels;
  const database = () => { loadedModels ||= models(); return loadedModels; };

  async function collectLaptops() {
    const driver = browserDriver || require('puppeteer');
    const browser = await driver.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: 'networkidle0' });
      const cookieSelector = '#cookieBanner > div.acceptContainer > a';
      if (await page.$(cookieSelector) !== null) { await page.click(cookieSelector); await sleep(5000); }
      const links = await page.$$eval('div.caption > h4 > a.title', (anchors) => anchors.filter((anchor) => anchor.textContent.includes('Lenovo')).map((anchor) => anchor.href));
      const laptops = [];
      for (const link of links) {
        await page.goto(link, { waitUntil: 'networkidle0' });
        const title = await page.$eval('div.caption > h4.card-title', (element) => element.textContent.trim());
        const description = await page.$eval('p.description', (element) => element.textContent.trim());
        const basePrice = await page.$eval('h4.price', (element) => element.textContent.trim());
        const hddOptions = [];
        for (const button of await page.$$('div.swatches > button.btn.swatch:not(.disabled)')) {
          const size = await page.evaluate((element) => element.textContent.trim(), button);
          await button.click(); await sleep(1000);
          const price = await page.$eval('h4.price', (element) => element.textContent.trim());
          hddOptions.push({ size, price });
        }
        laptops.push({ title, description, basePrice, hddOptions });
      }
      return laptops;
    } finally {
      await browser.close();
    }
  }

  const priceNumber = (value) => {
    const price = Number(String(value).replace('$', '').trim());
    if (!Number.isFinite(price)) throw new Error('Preço inválido.');
    return price;
  };

  return {
    async scrapeAndSave() {
      const { sequelize, Laptop, HddOption } = database();
      await sequelize.sync();
      const laptops = await collectLaptops();
      for (const item of laptops) {
        const laptop = await Laptop.create({ title: item.title, description: item.description, basePrice: priceNumber(item.basePrice) });
        for (const option of item.hddOptions) await HddOption.create({ size: option.size, price: priceNumber(option.price), laptopId: laptop.id });
      }
    },
    async exportMySQLtoJSON() {
      const { Laptop, HddOption } = database();
      if (await Laptop.count() === 0) throw new Error('Nenhum dado encontrado no banco de dados.');
      const laptops = await Laptop.findAll({ include: [{ model: HddOption, attributes: ['size', 'price'] }], attributes: ['title', 'description', 'basePrice'] });
      const data = laptops.map((laptop) => ({ title: laptop.title, description: laptop.description, basePrice: `$${laptop.basePrice}`, hddOptions: laptop.hddOptions.map((option) => ({ size: option.size, price: `$${option.price}` })) }));
      await writeFile(path.join(outputDirectory, 'lenovo-laptops.json'), JSON.stringify(data, null, 2));
    },
    async generateSQL() {
      await dump({ output: path.join(outputDirectory, 'lenovo_laptops.sql') });
    },
    async generateJSON() {
      const data = await collectLaptops();
      await writeFile(path.join(outputDirectory, 'lenovo-laptops.json'), JSON.stringify(data, null, 2));
    },
    async close() {
      if (loadedModels) await loadedModels.sequelize.close();
    },
  };
}

const functions = createScraperFunctions();
module.exports = { ...functions, createScraperFunctions };
