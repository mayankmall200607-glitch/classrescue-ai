import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

const server = spawn(process.execPath, ['--watch', path.join('server', 'src', 'index.js')], {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});

const client = spawn(
  isWin ? 'npm.cmd' : 'npm',
  ['run', 'dev', '--prefix', 'client'],
  {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
    shell: isWin,
  }
);

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

