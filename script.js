const choices = [
  { name: '1) Padrão: Raspar e salvar no banco MySQL', value: '1' },
  { name: '2) Gerar arquivo SQL proveniente do banco MySQL', value: '2' },
  { name: '3) Gerar arquivo JSON a partir do banco MySQL', value: '3' },
  { name: '4) Gerar ambos os arquivos a partir do banco MySQL', value: '4' },
  { name: '5) Gerar arquivo JSON diretamente pela raspagem (sem banco de dados)', value: '5' },
  { name: '6) Cancelar', value: '6' },
];

async function main({ argv = process.argv.slice(2), prompt, loadFunctions = () => require('./src/scraperFunctions'), createDatabase = () => require('./createDatabase')() } = {}) {
  let action;
  if (argv.length) {
    if (argv.length !== 2 || argv[0] !== '--action' || !choices.some((choice) => choice.value === argv[1])) throw new Error('Uso: npm start -- --action <1-6>');
    [, action] = argv;
  } else {
    const ask = prompt || (await import('inquirer')).default.prompt;
    ({ action } = await ask([{ type: 'list', name: 'action', message: 'Escolha uma ação:', choices }]));
  }
  if (action === '6') { console.log('Ação cancelada.'); return; }
  const functions = loadFunctions();
  try {
    switch (action) {
      case '1': await createDatabase(); await functions.scrapeAndSave(); break;
      case '2': await functions.generateSQL(); break;
      case '3': await functions.exportMySQLtoJSON(); break;
      case '4': await functions.exportMySQLtoJSON(); await functions.generateSQL(); break;
      case '5': await functions.generateJSON(); break;
      default: throw new Error('Ação desconhecida!');
    }
  } finally {
    await functions.close?.();
  }
}

module.exports = { main };
if (require.main === module) main().catch((error) => { console.error('Erro ao executar ação:', error.message); process.exitCode = 1; });
