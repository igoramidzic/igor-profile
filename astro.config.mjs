// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import llms from './integrations/llms.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://amidzic.me',
  integrations: [llms()],
  vite: {
    plugins: [tailwindcss()],
  },
});
