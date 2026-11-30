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
3. Commit and push to `main` (see [Deploy](#deploy-cloudflare-workers)). The page shows the note, then the regular "about me" copy.

Job pages are marked `noindex`, so they stay out of search results. A slug that
matches an existing page (e.g. `keybank`) fails the build.

### Company-styled pages

This is the default for every application: the page borrows that company's own
landing-page look (design, styles, formatting) and is filled with information
about me. The plain template above is only a fallback. `src/pages/linear.astro`
(dark, Linear's language), `src/pages/campfire.astro` (Campfire's green and
lime), and `src/pages/owner.astro` (Owner's cream sheets and deep green) are
the examples; read one before starting another.

- **One self-contained file**: `src/pages/<company-slug>.astro`. It skips the
  `Base` layout, so it carries its own `<head>` (title, description, `noindex`,
  the two `rel="alternate"` links from "AI-readable pages" below) and one
  `<style is:global>` block. Do not also add `src/content/jobs/<slug>.md` for
  the same company.
- **Take the look from the live site, not from memory.** Open the company's
  landing page and read the computed styles: colors, fonts, type scale,
  letter-spacing, button and card shapes, radii, container width, and the order
  of the sections. Put them in `:root` tokens and mirror the structure with my
  own content (their hero becomes my hero, their feature cards my work, and so
  on).
- **Fonts**: use the company's font only if it is open (Inter for Linear). If it
  is licensed (Campfire's Denim), use the closest `@fontsource` font and name
  the swap in the comment at the top of the file.
- **Do not redraw a detailed hero picture.** If their hero is a full-bleed
  photo, video, or detailed illustration, do not recreate it in SVG or CSS; it
  looks crude. Use a properly licensed stock photo (see `src/pages/tesla.astro`:
  an Unsplash photo saved under `public/<slug>/` in two sizes, credited in the
  file's top comment and the footer note, with the text laid out around the
  subject), or design a hero that needs no picture (large type, a soft
  background, key numbers). The hero does not have to match theirs exactly.
- **Do not copy their assets.** No font files, photos, illustrations, customer
  logos, or copy from their site. Product mock-ups are built in HTML and CSS
  with my own content. Keep the footer line that says the page is personal and
  not affiliated with or endorsed by the company.
- **Files**: cover letter text in `src/data/<slug>/<role>.txt` (imported with
  `?raw`), resume PDF in `public/<slug>/`, both copied from the vault
  application folder.
- **Check it** at desktop and phone widths, with reduced motion in mind, and
  read `dist/<slug>.md` after `pnpm build` to see that the Markdown twin reads
  well (`data-llm-skip` and `data-llm-text` fix what does not).

## AI-readable pages

The site is set up for AI tools and agents to read cleanly:

- **`/llms.txt`**: a short Markdown index of the site ([llmstxt.org](https://llmstxt.org)),
  built from `src/data/profile.ts` by `src/pages/llms.txt.ts`.
- **A Markdown twin of every page**, generated from the built HTML by
  `integrations/llms.mjs`: `/finnear` → `/finnear.md`, `/` → `/index.md`. Job
  pages also get `/<slug>/llms.txt`. `/llms-full.txt` has every indexable page
  in one file (job pages are left out, like they are from search).
- **Content negotiation**: `worker/index.js` serves the Markdown twin at the
  normal URL when a request prefers `text/markdown`, so an agent fetching
  `amidzic.me/linear` gets clean text. Browsers always get HTML.
- **Discovery**: every page links its twin with
  `<link rel="alternate" type="text/markdown">` (in `Base.astro`) and a `Link`
  header. The home page carries schema.org `Person` JSON-LD.

New pages need nothing extra if they use the `Base` layout. A custom page that
skips it (like `linear.astro`) should copy the two `rel="alternate"` links into
its `<head>`. To steer how a page reads as Markdown, use these attributes:
`data-llm-skip` (leave the element out), `data-llm-text="..."` (replace its
contents), and `data-llm-heading="..."` (add a heading before it).
Anything `aria-hidden="true"` is left out automatically.

## Analytics

PostHog (project "amidzic.me") records pageviews, referrers, UTM tags and
devices on every page. `integrations/posthog.mjs` injects the snippet into each
page's `<head>`, company-styled pages included, so new pages need nothing.
It only runs on `amidzic.me`, so local dev and previews send no events.
Events and the SDK go through the Worker at `amidzic.me/_r/*` (see
`worker/index.js`), which forwards them to PostHog, so ad blockers don't drop them.
To keep your own visits out of the stats, open `amidzic.me/?internal=1` once in
each browser you use. It tags that browser as internal ("Internal / Test users"
cohort) until its cookies are cleared.

## Font loading

Pages import their fonts from `@fontsource` like normal; nothing else is
needed. After the build, `integrations/fonts.mjs` reads each page's
`@font-face` rules, preloads the Latin font files that page uses (so they
download alongside the CSS rather than after it), and adds a tiny inline gate
that keeps the page hidden, with its CSS entrance animations paused, until those
fonts are ready, then fades it in. The gate waits at most 1s; after that the
page shows in the fallback font and swaps as before. Without JavaScript nothing
is hidden. The Worker caches `/_astro/*` (fingerprinted CSS, fonts, JS) for a
year, so repeat visits read fonts from the browser cache.

## Where things live

| What               | Where                                                  |
| ------------------ | ------------------------------------------------------ |
| About-me copy      | `src/components/Bio.astro` (home + job pages)          |
| Org pages          | `src/pages/<slug>.astro`, data in `src/data/profile.ts` |
| Job pages          | `src/content/jobs/*.md`, route `src/pages/[job].astro` |
| Company-styled job pages | `src/pages/linear.astro`, `src/pages/campfire.astro`, `src/pages/owner.astro` |
| Brand logos        | `public/logos/*`                                       |
| Colors / theme     | `src/styles/global.css` (`:root` tokens)               |

## Deploy (Cloudflare Workers)

This is a fully static Astro site. Cloudflare Workers serves `dist/` using
`wrangler.jsonc`, with a small Worker (`worker/index.js`) in front that only
adds Markdown for AI tools and a few headers; no Astro Cloudflare adapter is
needed. An unknown page URL (e.g. `/<company>` with no landing page) redirects
to the home page with a 302; missing files like images still return 404.

### Deploying: push to `main`

The only way the site goes live is pushing to `main`. There is no deploy script
to run by hand.

Cloudflare Workers Builds connects the `igor-profile` Worker to this GitHub
repository, the same way Finnear's Workers are set up. Every push to `main`
(including a merged pull request) builds and deploys the site; other branches
do not deploy. Nothing is stored in GitHub: no workflow file and no secrets.
Build status shows on each commit as "Workers Builds: igor-profile" and under
the Worker's **Settings → Builds** in Cloudflare.

The Workers Builds settings, if the connection ever has to be made again:

- Worker name: `igor-profile` (must match `name` in `wrangler.jsonc`)
- Production branch: `main`, root directory: repository root
- Build command: `pnpm build`
- Deploy command: `pnpm exec wrangler deploy`

### Previewing the Worker locally

`pnpm dev` does not run `worker/index.js`. To check Worker behavior (Markdown
for AI tools, the unknown-page redirect) before pushing:

```bash
pnpm preview:cloudflare # build and serve with Cloudflare's local runtime
```

After checking the deployed `workers.dev` URL, attach `igoramidzic.com` under the
Worker's **Settings → Domains & Routes** as a custom domain and complete the DNS
cutover from Vercel. The canonical site URL in `astro.config.mjs` stays the same.
Retire the Vercel deployment after confirming the custom domain works.

Vercel Analytics has been removed. Configure Cloudflare Web Analytics separately
if visitor analytics are wanted.

If using **Cloudflare Pages** instead, use build command `pnpm build` and output
directory `dist`; Pages does not use this Workers deployment configuration.

See [Cloudflare's Astro deployment guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/#if-you-have-a-static-site).
