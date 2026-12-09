// Starts a dev server from its own workspace folder, whatever the caller's cwd.
// Usage: node scripts/dev.mjs mobile|landing
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = {
  mobile: { cwd: join(root, 'apps/mobile'), cmd: 'npx expo start --web --port 8081' },
  landing: { cwd: join(root, 'apps/web'), cmd: 'npx next dev --port 3000' },
};
const target = targets[process.argv[2] ?? 'mobile'];
if (!target) {
  console.error(`Unknown target. Use one of: ${Object.keys(targets).join(', ')}`);
  process.exit(1);
}
const child = spawn(target.cmd, { cwd: target.cwd, stdio: 'inherit', shell: true });
child.on('exit', (code) => process.exit(code ?? 0));
