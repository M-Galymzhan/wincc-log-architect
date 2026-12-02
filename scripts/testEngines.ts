import { spawnSync } from 'node:child_process';

const result = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vitest', 'run'],
  { stdio: 'inherit', shell: true }
);

process.exit(result.status ?? 1);
