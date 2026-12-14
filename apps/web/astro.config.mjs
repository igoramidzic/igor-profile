// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync } from 'node:fs';
import llms from './integrations/llms.mjs';
import posthog from './integrations/posthog.mjs';
import fonts from './integrations/fonts.mjs';
import chatWidget from './integrations/chat-widget.mjs';

// Where the chat's backend lives.
// - `astro dev` uses the dev deployment `convex dev` wrote to
//   packages/backend/.env.local.
// - A build uses the production deployment below. The URL is public (it is in
//   every visitor's browser), so it is safe to commit.
// - PUBLIC_CONVEX_URL overrides both; `convex deploy --cmd` sets it (see
//   scripts/build.mjs at the repo root).
const PRODUCTION_CONVEX_URL = 'https://superb-barracuda-876.convex.cloud';
const backendEnvFile = new URL('../../packages/backend/.env.local', import.meta.url);
const devConvexUrl = existsSync(backendEnvFile)
  ? readFileSync(backendEnvFile, 'utf8').match(/^CONVEX_URL=(.+)$/m)?.[1].trim()
  : undefined;
const convexUrl =
  process.env.PUBLIC_CONVEX_URL ||
  (process.argv.includes('dev') ? devConvexUrl : PRODUCTION_CONVEX_URL) ||
  '';

// https://astro.build/config
export default defineConfig({
  site: 'https://amidzic.me',
  // Old job-page slugs that moved.
  redirects: {
    '/riot-games': '/riot',
    '/keybank-ai': '/keybank',
  },
  integrations: [react(), llms(), posthog(), fonts(), chatWidget()],
  vite: {
    plugins: [tailwindcss()],
    define: {
      'import.meta.env.PUBLIC_CONVEX_URL': JSON.stringify(convexUrl),
    },
  },
});
