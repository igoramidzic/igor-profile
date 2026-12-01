// `pnpm dev` for the backend: runs `convex dev`, and once the deployment is
// reachable, copies the agent's settings from the repo's .env into it.
//
// Convex functions read environment variables from the deployment, not from
// files on disk. A local deployment only exists while `convex dev` is running,
// so the copy has to happen alongside it rather than before it.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMES = ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL'];
const envFile = join(dirname(fileURLToPath(import.meta.url)), '../../../.env');

function readSettings() {
  const settings = new Map();
  if (!existsSync(envFile)) return settings;
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match || !NAMES.includes(match[1])) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    if (value) settings.set(match[1], value);
  }
  return settings;
}

/** True once every setting is on the deployment. False if it is not reachable yet. */
function pushSettings(settings) {
  for (const [name, value] of settings) {
    // The value goes in on stdin so it never appears in the process list.
    const result = spawnSync('npx', ['convex', 'env', 'set', name], {
      input: value,
      stdio: ['pipe', 'ignore', 'ignore'],
    });
    if (result.status !== 0) return false;
  }
  return true;
}

const dev = spawn('npx', ['convex', 'dev'], { stdio: 'inherit' });
dev.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => dev.kill(signal));

const settings = readSettings();
if (!settings.has('ANTHROPIC_API_KEY')) {
  console.log(
    '\n[agent] ANTHROPIC_API_KEY is not set in .env at the repo root, so the chat will say it is not set up.\n' +
      '[agent] Copy .env.example to .env, add the key, and restart `pnpm dev`.\n',
  );
} else {
  let attempts = 0;
  const timer = setInterval(() => {
    attempts += 1;
    if (pushSettings(settings)) {
      clearInterval(timer);
      console.log(`[agent] Copied ${[...settings.keys()].join(', ')} from .env to the Convex dev deployment.`);
    } else if (attempts >= 20) {
      clearInterval(timer);
      console.error('[agent] Could not copy settings from .env to the Convex deployment. Set them with `pnpm convex env set`.');
    }
  }, 3000);
}
