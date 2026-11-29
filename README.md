# amidzic.me

Personal site for Igor Amidzic — software engineer at KeyBank & founder of
Finnear (finnear.app).
A clean, Linear-inspired light theme (indigo `#5E6AD2` accent, hairline borders,
near-white surfaces, Inter), a profile hero, a scroll-animated career timeline
(most recent first), and pages for Finnear, Kualia (sunset), and past roles. Written to be easily understood by
anyone, recruiters included.

## Stack

- **Astro** (static output) — fast, SEO-friendly single page
- **Tailwind CSS v4** + CSS custom properties for theming (light only)
- **Inter** (self-hosted via `@fontsource-variable/inter`)
- **simple-icons** for the GitHub / LinkedIn / Threads marks
- One small vanilla TS island for scroll animations (no framework runtime, tiny
  JS). Honors `prefers-reduced-motion`.

## Develop

Use Node.js 22 (see `.node-version`) and pnpm 12.5.1 (pinned in `package.json`).

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # static site → dist/
pnpm preview    # preview the production build
```

## Job landing pages

Each company I apply to can get its own page, like `amidzic.me/linear`.

1. Copy `src/content/jobs/_template.md` to `src/content/jobs/<company-slug>.md`
   (lowercase, dashes: `linear.md`, `rocket-money.md`).
2. Fill in `company`, `roles` (one or more), `applied`, and a short note.
3. Build and deploy. The page shows the note, then the regular "about me" copy.

Job pages are marked `noindex`, so they stay out of search results. A slug that
matches an existing page (e.g. `keybank`) fails the build.

## Where things live

| What               | Where                                                  |
| ------------------ | ------------------------------------------------------ |
| About-me copy      | `src/components/Bio.astro` (home + job pages)          |
| Org pages          | `src/pages/<slug>.astro`, data in `src/data/profile.ts` |
| Job pages          | `src/content/jobs/*.md`, route `src/pages/[job].astro` |
| Brand logos        | `public/logos/*`                                       |
| Colors / theme     | `src/styles/global.css` (`:root` tokens)               |

## Deploy (Cloudflare Workers)

This is a fully static Astro site. Cloudflare Workers serves `dist/` directly
using `wrangler.jsonc`; no Worker script or Astro Cloudflare adapter is needed.
Unknown URLs return 404 instead of falling back to the homepage.

```bash
pnpm install --frozen-lockfile
pnpm preview:cloudflare # build and preview using Cloudflare's local runtime
pnpm exec wrangler login # authenticate once for local deployments
pnpm run deploy         # build and deploy to Cloudflare Workers
```

For Git deployments, connect this repository in Cloudflare Workers & Pages and
create a **Worker** with these build settings:

- Worker name: `igoramidzic` (must match `name` in `wrangler.jsonc`)
- Build command: `pnpm build`
- Deploy command: `pnpm exec wrangler deploy`
- Root directory: repository root

After checking the deployed `workers.dev` URL, attach `igoramidzic.com` under the
Worker's **Settings → Domains & Routes** as a custom domain and complete the DNS
cutover from Vercel. The canonical site URL in `astro.config.mjs` stays the same.
Retire the Vercel deployment after confirming the custom domain works.

Vercel Analytics has been removed. Configure Cloudflare Web Analytics separately
if visitor analytics are wanted.

If using **Cloudflare Pages** instead, use build command `pnpm build` and output
directory `dist`; Pages does not use this Workers deployment configuration.

See [Cloudflare's Astro deployment guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/#if-you-have-a-static-site).
