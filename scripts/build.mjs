// `pnpm build`, which is also what Cloudflare Workers Builds runs on every
// push to main.
//
// With CONVEX_DEPLOY_KEY set (production builds), Convex deploys the backend
// first and then runs the site build with PUBLIC_CONVEX_URL pointing at it, so
// the chat's backend and frontend always ship together. Without the key (a
// local build), only the site is built, against whatever backend
// apps/web/astro.config.mjs finds.
import { spawnSync } from 'node:child_process';

const run = (command, args) => {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (process.env.CONVEX_DEPLOY_KEY) {
  run('pnpm', [
    '--filter',
    '@igor/backend',
    'exec',
    'convex',
    'deploy',
    '--cmd',
    'pnpm --workspace-root exec turbo run build',
    '--cmd-url-env-var-name',
    'PUBLIC_CONVEX_URL',
  ]);
} else {
  run('pnpm', ['exec', 'turbo', 'run', 'build']);
}
