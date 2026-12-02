# amidzic.me

Personal site for Igor Amidzic — software engineer at KeyBank & founder of
Finnear (finnear.app).

The home page is a short introduction, a menu of where I've applied, and my
experience. Around it are pages for Finnear, Kualia (sunset), past roles, and a
landing page for each company I apply to. Every page has a chat in its corner
with an AI agent that answers questions about my work. Written to be easily
understood by anyone, recruiters included.

## Layout

A pnpm + Turborepo monorepo:

| Folder             | What it is                                                        |
| ------------------ | ----------------------------------------------------------------- |
| `apps/web`         | The site. Astro, static output, served by a Cloudflare Worker.    |
| `packages/backend` | The agent's backend on Convex: chat storage, limits, the model.   |
| `packages/profile` | Data both of those read: my applications and what the agent knows. |

## Stack

- **Astro** (static output) with **Tailwind CSS v4**. Light theme only: warm
  paper, near-black ink, one green signal color, Geist and Geist Mono
  (`apps/web/src/styles/global.css`).
- **React** for one thing, the popup chat (`apps/web/src/components/chat`),
  built from shadcn/ui and [AI Elements](https://ai-sdk.dev/elements)
  components that were copied in and trimmed (`apps/web/src/components/ui`,
  `apps/web/src/components/ai-elements`). It is not an Astro island: a small
  script injected into every page loads it (see [The chat popup](#the-chat-popup)).
- **Convex** for the chat's backend, with the official **Anthropic SDK**.
- **simple-icons** for the GitHub / LinkedIn / Threads marks, and a handful of
  **Nucleo** icons (`apps/web/src/lib/icons.ts`).

## Develop

Use Node.js 22 (see `.node-version`) and pnpm 12.5.1 (pinned in `package.json`).

```bash
pnpm install
cp .env.example .env   # then put your Anthropic API key in it
pnpm backend:setup     # first time only: pick or create the Convex dev deployment
pnpm dev               # site on http://localhost:4321, plus the Convex backend
```

`pnpm backend:setup` is only needed on a machine that has no
`packages/backend/.env.local` yet. It is Convex asking which dev deployment to
use: pick the existing `igor-profile` project and a local deployment. The site
reads that file to find the dev backend.

`pnpm dev` runs both apps through Turborepo. On start it copies
`ANTHROPIC_API_KEY` (and `ANTHROPIC_MODEL`, if set) from `.env` into the Convex
dev deployment, because Convex functions read settings from the deployment
rather than from files.

Other commands:

```bash
pnpm build       # build the site into apps/web/dist
pnpm typecheck   # TypeScript across all three packages
pnpm convex ...  # the Convex CLI, e.g. `pnpm convex dashboard`
```

## The agent

The chat in the corner of every page is an AI agent that answers questions
about my background. It is told to be accurate rather than flattering,
including about gaps.

**How a message flows** (`packages/backend/convex`):

1. `chat.send` checks the rate limits, saves the visitor's message and an empty
   reply, and schedules `agent.respond`.
2. `agent.respond` first asks a small model whether the message is fit to
   answer (`lib/screen.ts`). Sexual, abusive, or hateful messages are erased
   and get a fixed note instead of an answer.
3. Otherwise it runs the main model with three tools (`lib/tools.ts`):
   `read_profile` reads a section of my background, `list_applications` reads
   my applications, and `read_application_page` reads the page I wrote for one
   company. As the model thinks, calls tools, and writes, the reply is saved to
   the database several times a second.
4. The browser is subscribed to that reply, so it streams in. Because the work
   happens on the server and the state is in the database, reloading the page
   mid-answer picks up exactly where it is.

Visitors are anonymous. The browser keeps a random id in `localStorage`, and
the conversation is stored under it.

**It knows which company's page it is on.** On a company application page the
browser sends that page's slug with every call. The backend only uses a slug
from the list of application pages (`applicationPages` in `packages/profile`)
and treats anything else as the home page. It
keeps a separate conversation for each page, and adds a short note to the
agent's instructions saying which company the visitor is looking at and what is
on record for that application (`pageContext` in `lib/prompt.ts`). Nothing a
visitor types goes into the instructions. The home page and the pages about my
past work share one general conversation.

`read_application_page` fetches the page's Markdown twin from the live site
(`https://amidzic.me/<slug>.md`, see [AI-readable pages](#ai-readable-pages))
and keeps it in the database for an hour. A page that is not deployed yet
cannot be read; the agent then answers from my background and says so. Whether
an application was actually submitted comes only from `list_applications`: a
company with a page but no entry in `applications.ts`, or whose roles are all
`prepared`, is described as prepared, not applied.

**Links and resumes.** The agent links company pages (`/<slug>`) whenever it
mentions one, from any page. Each page's resume PDFs (`apps/web/public/<slug>/*.pdf`)
are listed in `pages.generated.ts`; the agent offers the one for the page it is
on, or for a company a visitor names (`list_applications` returns the paths),
and the chat shows a link to any of those files as a button that opens it in a new tab
(`AnswerLink` in `AssistantMessage.tsx`). There is no general resume, so on the
home page it asks which company or points to LinkedIn. A new resume needs
nothing extra: the list is rebuilt whenever Astro starts.

**What it knows** is `packages/profile/src/knowledge.ts`, and nothing else.
That file is public-safe by construction: it holds the same material as my
resumes and this site, and leaves out anything I would not put on a resume
(phone, address, pay, demographics). To change what the agent can say, edit
that file. Its instructions are in `packages/backend/convex/lib/prompt.ts`.

**Settings**, all in `packages/backend/convex/lib`:

| What                         | Where       | Default                          |
| ---------------------------- | ----------- | -------------------------------- |
| Model that answers           | `config.ts` | `claude-opus-5-5` (or `ANTHROPIC_MODEL`) |
| How hard it thinks           | `config.ts` | `medium` effort                  |
| Model that screens messages  | `config.ts` | `claude-haiku-5-5`               |
| Messages per visitor         | `limits.ts` | 4 at once, then 6 a minute; 60 a day |
| Messages across all visitors | `limits.ts` | 150 an hour, 800 a day           |
| Longest message              | `limits.ts` | 6,000 characters                 |
| Longest conversation         | `limits.ts` | 30 messages                      |
| How long a fetched page is reused | `config.ts` | 1 hour                      |
| API key and its budget       | Claude Console | Workspace `amidzic.me`, limited to $20 a month |

The limits across all visitors are what cap the API bill if someone scripts
the chat, and the workspace's monthly limit is the hard stop behind them. When
that limit is reached the API turns requests down, and the chat says the agent
has hit its monthly budget instead of showing a generic error (`outOfBudget` in
`agent.ts`).

## The chat popup

A button in the bottom right corner of every page opens the chat: a window on
larger screens, a sheet that slides up on phones. The window has an expand
button that grows it into a large card while the page steps back behind it.

- **How it gets onto every page.** `apps/web/integrations/chat-widget.mjs`
  injects one small script (`src/components/chat/popup/entry.ts`) into every
  page, the same way the PostHog snippet is injected. The script waits until
  the page has loaded and the browser is idle, then loads the chat. A new page
  needs nothing: do not add the chat to a page by hand.
- **The list of application pages.** The same integration writes
  `packages/profile/src/pages.generated.ts` whenever Astro starts: every page
  file marked `noindex` whose title is `Igor Amidzic for <Company>`, plus the
  plain job pages. The backend uses it to check the slug a browser sends.
  Adding or removing a company page changes that file, so commit it and run
  `pnpm deploy:backend`; until the backend knows a page, the chat on it
  still works but answers without that page's context.
- **Isolation.** The chat lives in a shadow root (`popup/mount.tsx`) with its
  own Tailwind build, `src/styles/widget.css`, which is imported as text and
  never linked from a page. A page's styles cannot reach in and the chat's
  cannot leak out. Tailwind's `@property` rules do not work inside a shadow
  root, so `mount.tsx` registers them on the document.
- **Theme.** On the home page and the pages about my past work the popup uses
  the site's own look. On a company page it reads that page's look at runtime
  (`popup/theme.ts`): background and text color from `<body>`, the font, and
  the accent and corner radius from the page's most common solid button. If a
  page comes out wrong, add an entry for its slug to `THEME_OVERRIDES` in that
  file (`accent`, `bg`, `text`, `font`, or `buttonRadius`).
- **What it says.** The greeting and the opening questions come from
  `popup/config.ts` and `popup/suggestions.ts`: questions about the company
  and its roles on an application page, general ones elsewhere.
- **Scrolling.** The conversation does not follow a reply as it streams. The
  visitor's question is scrolled to the top once and the reply grows beneath
  it (`ChatMessages.tsx`). The arrow button that appears below is the
  exception: after it, the box stays at the end, the rest of the reply
  included, until the visitor scrolls it themselves.
- **Expanded view.** `popup/recede.ts` scales and clips `<body>` to make the
  page look like a card behind the chat, corrects the page's own fixed
  elements so they do not jump, and removes every style it added when the view
  closes. The popup's element sits beside `<body>`, not inside it, for this
  reason.
- **Opening it from a page.** There is no in-page button; the corner launcher
  is the only way in.

## Applications menu

The "Applications" menu on the home page lists every company I've applied to,
or have an application ready for, and where each stands. It reads `packages/profile/src/applications.ts`:

- Add a company when its application is prepared, with its roles as `prepared`
  (ready, not submitted). Set a role to `applied` once it is submitted, and
  `applied` (the date) to the submit date. The count on the menu button leaves
  prepared ones out.
- Set `slug` when the company has a landing page, and the row opens it in a new tab.
- Set `logo` to the company's slug on [simpleicons.org](https://simpleicons.org), or, when it
  has none there, to an image saved under `apps/web/public/logos/companies/`
  (the company's own site icon). Without a logo the row shows an initial.
- Change a role's `status` (`prepared`, `applied`, `interviewing`, `offer`, `closed`) as
  things move. A company shows the furthest-along status of its roles.

The agent reads the same file, so it can answer "did he apply to X?".

## Job landing pages

Each company I apply to can get its own page, like `amidzic.me/linear`.

1. Copy `apps/web/src/content/jobs/_template.md` to `apps/web/src/content/jobs/<company-slug>.md`
   (lowercase, dashes: `linear.md`, `rocket-money.md`).
2. Fill in `company`, `roles` (one or more), `applied`, and a short note.
3. Commit and push to `main` (see [Deploy](#deploy-cloudflare-workers)). The page shows the note, then the regular "about me" copy.

Job pages are marked `noindex`, so they stay out of search results. A slug that
matches an existing page (e.g. `keybank`) fails the build.

### Company-styled pages

This is the default for every application: the page borrows that company's own
landing-page look (design, styles, formatting) and is filled with information
about me. The plain template above is only a fallback. `apps/web/src/pages/linear.astro`
(dark, Linear's language), `apps/web/src/pages/campfire.astro` (Campfire's green and
lime), and `apps/web/src/pages/owner.astro` (Owner's cream sheets and deep green) are
the examples; read one before starting another.

- **One self-contained file**: `apps/web/src/pages/<company-slug>.astro`. It skips the
  `Base` layout, so it carries its own `<head>` (title, description, `noindex`,
  the two `rel="alternate"` links from "AI-readable pages" below) and one
  `<style is:global>` block. Do not also add `apps/web/src/content/jobs/<slug>.md` for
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
  looks crude. Use a properly licensed stock photo (see `apps/web/src/pages/tesla.astro`:
  an Unsplash photo saved under `apps/web/public/<slug>/` in two sizes, credited in the
  file's top comment and the footer note, with the text laid out around the
  subject), or design a hero that needs no picture (large type, a soft
  background, key numbers). The hero does not have to match theirs exactly.
- **Do not copy their assets.** No font files, photos, illustrations, customer
  logos, or copy from their site. Product mock-ups are built in HTML and CSS
  with my own content. Keep the footer line that says the page is personal and
  not affiliated with or endorsed by the company.
- **Files**: cover letter text in `apps/web/src/data/<slug>/<role>.txt` (imported with
  `?raw`), resume PDF in `apps/web/public/<slug>/`, both copied from the vault
  application folder.
- **The chat popup** appears on the page by itself (see
  [The chat popup](#the-chat-popup)) and takes its colors from the page. Keep
  the bottom right corner free of the page's own fixed buttons, look at the
  popup once on the new page, and add a `THEME_OVERRIDES` entry if it picked
  the wrong accent.
- **Check it** at desktop and phone widths, with reduced motion in mind, and
  read `apps/web/dist/<slug>.md` after `pnpm build` to see that the Markdown twin reads
  well (`data-llm-skip` and `data-llm-text` fix what does not).

## AI-readable pages

The site is set up for AI tools and agents to read cleanly:

- **`/llms.txt`**: a short Markdown index of the site ([llmstxt.org](https://llmstxt.org)),
  built from `apps/web/src/data/profile.ts` by `apps/web/src/pages/llms.txt.ts`.
- **A Markdown twin of every page**, generated from the built HTML by
  `apps/web/integrations/llms.mjs`: `/finnear` → `/finnear.md`, `/` → `/index.md`. Job
  pages also get `/<slug>/llms.txt`. `/llms-full.txt` has every indexable page
  in one file (job pages are left out, like they are from search).
- **Content negotiation**: `apps/web/worker/index.js` serves the Markdown twin at the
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
devices on every page. `apps/web/integrations/posthog.mjs` injects the snippet into each
page's `<head>`, company-styled pages included, so new pages need nothing.
It only runs on `amidzic.me`, so local dev and previews send no events.
Events and the SDK go through the Worker at `amidzic.me/_r/*` (see
`apps/web/worker/index.js`), which forwards them to PostHog, so ad blockers don't drop them.
To keep your own visits out of the stats, open `amidzic.me/?internal=1` once in
each browser you use. It tags that browser as internal ("Internal / Test users"
cohort) until its cookies are cleared.

Every event carries `site_page` (the page's slug, or `home`), `application_page`,
and on company pages `company`, so anything can be broken down by which
application a visitor was looking at.

The chat adds its own events (`apps/web/src/components/chat/analytics.ts`):
`chat opened`, `chat closed`, `chat expanded` / `chat shrunk`,
`chat suggestion clicked`, `chat conversation started`, `chat message sent`
(message number, length, typed or suggestion), `chat message failed` (why),
`chat reply stopped`, `chat reply retried` and `chat new conversation`. Sending
a message creates a person profile for the visitor with their first and last
chat page and company; visitors who only browse stay anonymous.

The agent reports each reply as PostHog LLM analytics
(`packages/backend/convex/lib/analytics.ts`): a `$ai_generation` per model
request (model, tokens, cache use, latency, tools called; PostHog adds the
cost) and a `$ai_trace` per reply with its outcome (complete, stopped, refused,
empty, removed, failed). They are filed under the visitor's PostHog id, which
the browser sends with each message, so they sit next to that visitor's other
events; see them under LLM analytics in PostHog. The question and answer text
are included; set `CAPTURE_CONTENT` to `false` in that file to send only the
numbers. The chat's session id is never sent to PostHog.

## Font loading

Pages import their fonts from `@fontsource` like normal; nothing else is
needed. After the build, `apps/web/integrations/fonts.mjs` reads each page's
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
| Home page          | `apps/web/src/pages/index.astro`                       |
| Chat UI            | `apps/web/src/components/chat` (the popup itself in `popup/`) |
| Chat styles        | `apps/web/src/styles/widget.css`, `apps/web/src/styles/chat.css` |
| What puts the chat on each page | `apps/web/integrations/chat-widget.mjs`     |
| Agent backend      | `packages/backend/convex`                              |
| What the agent knows | `packages/profile/src/knowledge.ts`                  |
| Applications list  | `packages/profile/src/applications.ts`                 |
| About-me copy      | `apps/web/src/components/Bio.astro` (plain job pages)  |
| Org pages          | `apps/web/src/pages/<slug>.astro`, data in `apps/web/src/data/profile.ts` |
| Job pages          | `apps/web/src/content/jobs/*.md`, route `apps/web/src/pages/[job].astro` |
| Company-styled job pages | `apps/web/src/pages/linear.astro`, `apps/web/src/pages/campfire.astro`, `apps/web/src/pages/owner.astro` |
| Brand logos        | `apps/web/public/logos/*`                              |
| Colors / theme     | `apps/web/src/styles/global.css` (`:root` tokens)      |

## Deploy

Two things are deployed: the site (Cloudflare Workers) and the agent's backend
(Convex). Both go live by pushing to `main`. There is no deploy script to run
by hand.

### The site: Cloudflare Workers

Astro pre-renders every page into `apps/web/dist`. Cloudflare Workers serves
that folder using `wrangler.jsonc`, with a small Worker
(`apps/web/worker/index.js`) in front that only adds Markdown for AI tools and
a few headers; no Astro Cloudflare adapter is needed. An unknown page URL
(e.g. `/<company>` with no landing page) redirects to the home page with a
302; missing files like images still return 404.

Cloudflare Workers Builds connects the `igor-profile` Worker to this GitHub
repository. Every push to `main` (including a merged pull request) builds and
deploys the site; other branches do not deploy. Build status shows on each
commit as "Workers Builds: igor-profile" and under the Worker's
**Settings → Builds** in Cloudflare.

The Workers Builds settings, if the connection ever has to be made again:

- Worker name: `igor-profile` (must match `name` in `wrangler.jsonc`)
- Production branch: `main`, root directory: repository root
- Build command: `pnpm build`
- Deploy command: `pnpm exec wrangler deploy`
- Build variable (optional): `CONVEX_DEPLOY_KEY` (see below)

`wrangler.jsonc` stays at the repository root, pointing into `apps/web`, so
those two commands work from there.

### The agent: Convex

The backend runs on the Convex project `igor-profile` (team `igor-amidzic`).
Its production URL is committed in `apps/web/astro.config.mjs`, which is what a
site build points the chat at. The Anthropic key is set on the production
deployment (`pnpm convex env list --prod` shows the names).

Both deploy on every push to `main`: Cloudflare's build has a Convex deploy
key, so it deploys the backend first and then the site. If the backend deploy
fails, the build stops and the live site is left as it was. To deploy the
backend on its own:

```bash
pnpm deploy:backend
```

How the deploy key is set up (and how to set it again). `pnpm build` runs
`scripts/build.mjs`, and when `CONVEX_DEPLOY_KEY` is set it runs
`convex deploy` first and then builds the site against that deployment:

1. In the [Convex dashboard](https://dashboard.convex.dev/t/igor-amidzic/igor-profile),
   switch to **Production**, then **Settings → Deploy keys → Generate**.
2. Add it to the Worker's **Settings → Builds → Variables and secrets** in
   Cloudflare, as a secret named `CONVEX_DEPLOY_KEY`.

To rotate the Anthropic key:

```bash
pnpm convex env set ANTHROPIC_API_KEY --prod
```

### Previewing the Worker locally

`pnpm dev` does not run `apps/web/worker/index.js`. To check Worker behavior (Markdown
for AI tools, the unknown-page redirect) before pushing:

```bash
pnpm preview:cloudflare # build and serve with Cloudflare's local runtime
```

After checking the deployed `workers.dev` URL, attach `igoramidzic.com` under the
Worker's **Settings → Domains & Routes** as a custom domain and complete the DNS
cutover from Vercel. The canonical site URL in `apps/web/astro.config.mjs` stays the same.
Retire the Vercel deployment after confirming the custom domain works.

Vercel Analytics has been removed. Configure Cloudflare Web Analytics separately
if visitor analytics are wanted.

If using **Cloudflare Pages** instead, use build command `pnpm build` and output
directory `apps/web/dist`; Pages does not use this Workers deployment configuration.

See [Cloudflare's Astro deployment guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/#if-you-have-a-static-site).
