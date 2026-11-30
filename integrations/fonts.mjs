// Stops pages from flashing a fallback font before the real one loads.
//
// The fonts come from @fontsource, whose @font-face rules use
// `font-display: swap`. Without help, the browser only finds out which font
// files a page needs after its CSS has downloaded and the page has been laid
// out, so the first frames paint in a system font and then jump.
//
// After `astro build`, for every page in dist/ this:
//
// 1. Preloads its fonts. It reads the @font-face rules in the page's CSS
//    (linked stylesheets and inline <style>), keeps the Latin-subset files of
//    the families the page actually uses, and adds
//    <link rel="preload" as="font"> for each at the top of <head>, so they
//    download in parallel with the CSS instead of after it.
//
// 2. Holds the first paint until those fonts are ready. A few lines of inline
//    script hide the page (and pause its CSS entrance animations) until
//    document.fonts has loaded them, then fade it in, so the entrance plays
//    once, in the right font. It never waits longer than MAX_WAIT_MS: past
//    that the page shows with the fallback and swaps as before. Without
//    JavaScript nothing is hidden. Cached fonts resolve almost immediately.
//
// New pages are covered automatically; nothing to add to a page's <head>.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_WAIT_MS = 1000;

async function findPages(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '_astro') out.push(...(await findPages(full)));
    } else if (entry.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

const unquote = (s) => s.trim().replace(/^["']|["']$/g, '');
const prop = (body, name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i'))?.[1].trim();

/** Latin (or unsubsetted) woff2 faces declared in `css`. */
function latinFaces(css) {
  const faces = [];
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const family = prop(body, 'font-family');
    const url = body.match(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/i)?.[1];
    if (!family || !url) continue;
    const range = prop(body, 'unicode-range');
    // Fontsource names its Latin subset "<font>-latin-..." ("-latin-ext-" is
    // the extended one). Otherwise, look for the range covering U+0000-00FF,
    // however the minifier wrote it (U+0000-00FF, U+0-FF, U+??).
    const latin = /-latin-(?!ext)/.test(url) || (!/-latin-ext-/.test(url) && /U\+(?:0+-0*FF|\?\?)(?![0-9A-F?])/i.test(range ?? ''));
    if (range && !latin) continue;
    faces.push({
      family: unquote(family),
      style: prop(body, 'font-style') ?? 'normal',
      // A variable font's range ("100 900") loads the same file at any weight.
      weight: (prop(body, 'font-weight') ?? '400').split(/\s+/)[0],
      url,
    });
  }
  return faces;
}

/** The gate: hide until fonts load (capped), then fade in. */
function gate(faces) {
  const fonts = [...new Set(faces.map((f) => `${f.style} ${f.weight} 1em "${f.family}"`))];
  const style =
    'html.fonts-pending body{opacity:0}' +
    'html.fonts-pending *,html.fonts-pending *::before,html.fonts-pending *::after{animation-play-state:paused!important}' +
    'html.fonts-reveal body{transition:opacity .2s ease-out}' +
    '@media (prefers-reduced-motion:reduce){html.fonts-reveal body{transition:none}}';
  const script = `(function(d,w){var h=d.documentElement,f=d.fonts;if(!f||!f.load||!w.Promise)return;var on=1;h.classList.add('fonts-pending');function done(){if(!on)return;on=0;h.classList.add('fonts-reveal');h.classList.remove('fonts-pending');setTimeout(function(){h.classList.remove('fonts-reveal')},300)}Promise.all(${JSON.stringify(fonts)}.map(function(x){return f.load(x)})).then(done,done);setTimeout(done,${MAX_WAIT_MS})})(document,window)`;
  return `<style>${style}</style><script>${script}</script>`;
}

export default function fonts() {
  return {
    name: 'font-loading',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const cssCache = new Map();
        const readCss = async (href) => {
          if (!cssCache.has(href)) {
            cssCache.set(href, await readFile(join(root, href), 'utf8').catch(() => ''));
          }
          return cssCache.get(href);
        };

        let count = 0;
        for (const file of await findPages(root)) {
          let html = await readFile(file, 'utf8');
          if (html.includes('rel="preload" as="font"') || !/<\/head>/i.test(html)) continue;

          const head = html.slice(0, html.search(/<\/head>/i));
          const sheets = [...head.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/gi)]
            .map(([tag]) => tag.match(/href="(\/[^"]+\.css)"/)?.[1])
            .filter(Boolean);
          const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
          const css = [...(await Promise.all(sheets.map(readCss))), ...inline].join('\n');

          // Only families the page refers to outside their own @font-face.
          const usage = (css.replace(/@font-face\s*\{[^}]*\}/gi, '') + html).replace(/["']/g, '');
          const faces = latinFaces(css).filter((f) => usage.includes(f.family));
          const unique = [...new Map(faces.map((f) => [f.url, f])).values()];
          if (!unique.length) continue;

          const preloads = unique
            .map((f) => `<link rel="preload" href="${f.url}" as="font" type="font/woff2" crossorigin>`)
            .join('');
          // Preloads go right after <meta charset> so they start first; the gate
          // goes at the end of <head>, after the stylesheets that declare the fonts.
          html = html.replace(/(<meta charset[^>]*>)|(<head[^>]*>)/i, (m) => m + preloads);
          html = html.replace(/<\/head>/i, `${gate(unique)}</head>`);
          await writeFile(file, html);
          count++;
        }
        logger.info(`preloaded fonts on ${count} pages`);
      },
    },
  };
}
