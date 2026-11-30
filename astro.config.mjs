// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import llms from './integrations/llms.mjs';
import posthog from './integrations/posthog.mjs';
import fonts from './integrations/fonts.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://amidzic.me',
  // Old job-page slugs that moved.
  redirects: {
    '/riot-games': '/riot',
  },
  integrations: [llms(), posthog(), fonts()],
  vite: {
    plugins: [tailwindcss()],
  },
});
