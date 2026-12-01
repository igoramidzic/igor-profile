// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync } from 'node:fs';
import llms from './integrations/llms.mjs';
import posthog from './integrations/posthog.mjs';
import fonts from './integrations/fonts.mjs';

// Where the chat's backend lives. A production build gets PUBLIC_CONVEX_URL
// from `convex deploy` (see scripts/build.mjs at the repo root). In local dev
// it is read from the file `convex dev` writes in packages/backend. With
// neither, the site still builds and the chat shows as unavailable.
const backendEnvFile = new URL('../../packages/backend/.env.local', import.meta.url);
const localConvexUrl = existsSync(backendEnvFile)
  ? readFileSync(backendEnvFile, 'utf8').match(/^CONVEX_URL=(.+)$/m)?.[1].trim()
  : undefined;
const convexUrl = process.env.PUBLIC_CONVEX_URL || localConvexUrl || '';

// https://astro.build/config
export default defineConfig({
  site: 'https://amidzic.me',
  // Old job-page slugs that moved.
  redirects: {
    '/riot-games': '/riot',
  },
  integrations: [react(), llms(), posthog(), fonts()],
  vite: {
    plugins: [tailwindcss()],
    define: {
      'import.meta.env.PUBLIC_CONVEX_URL': JSON.stringify(convexUrl),
    },
  },
});
