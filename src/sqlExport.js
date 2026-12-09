const { spawn } = require('node:child_process');
const { mkdtemp, writeFile, open, rename, rm } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

// MySQL option-file quoting; credentials never appear in process arguments.
function optionValue(value) {
  return `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r')}"`;
}

async function dumpDatabase({ env = process.env, output = path.resolve('lenovo_laptops.sql'), spawnImpl = spawn } = {}) {
  const database = env.MYSQL_DB || 'web-scraper-db';
  const port = Number(env.MYSQL_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('MYSQL_PORT inválida.');
  const directory = await mkdtemp(path.join(os.tmpdir(), 'web-scraper-dump-'));
  const config = path.join(directory, 'client.cnf');
  // Temporary output stays beside the destination so rename is atomic.
  const temporary = `${output}.${path.basename(directory)}.tmp`;
  let handle;
  try {
    await writeFile(config, `[client]\nhost=${optionValue(env.MYSQL_HOST || 'localhost')}\nport=${port}\nuser=${optionValue(env.MYSQL_USER || 'root')}\npassword=${optionValue(env.MYSQL_PASSWORD || '')}\n`, { mode: 0o600 });
    handle = await open(temporary, 'wx', 0o600);
    await new Promise((resolve, reject) => {
      const child = spawnImpl('mysqldump', [`--defaults-file=${config}`, '--single-transaction', '--skip-lock-tables', '--hex-blob', '--databases', '--', database], {
        shell: false,
        stdio: ['ignore', handle.fd, 'pipe'],
        // Do not propagate MYSQL_PWD or inherited login configuration.
        env: { PATH: env.PATH || process.env.PATH, HOME: directory, MYSQL_TEST_LOGIN_FILE: path.join(directory, 'absent-login.cnf') },
      });
      // Drain errors without storing credentials or server details in output/logs.
      child.stderr?.resume();
      child.once('error', (error) => reject(new Error(error.code === 'ENOENT'
        ? 'Instale o cliente MySQL mysqldump para exportar SQL.' : 'Não foi possível iniciar mysqldump.', { cause: error })));
      child.once('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`mysqldump falhou (código ${code}). Verifique configuração e permissões do banco.`));
      });
    });
    await handle.close(); handle = undefined;
    await rename(temporary, output);
  } finally {
    if (handle) await handle.close();
    await rm(temporary, { force: true });
    await rm(directory, { recursive: true, force: true });
  }
}

module.exports = { dumpDatabase };
