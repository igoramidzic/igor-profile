// Makes the site easy for AI tools to read.
//
// After `astro build`, every page in dist/ gets a Markdown twin generated from
// its HTML, so the Markdown never drifts from what people see:
//
//   /finnear  ->  /finnear.md  and  /finnear/llms.txt
//   /         ->  /index.md
//   all indexable pages in one file -> /llms-full.txt
//
// /llms.txt itself (the curated index, https://llmstxt.org) is an Astro
// endpoint: src/pages/llms.txt.ts. The Worker in worker/index.js serves the
// Markdown at the normal URL when an agent asks for it (Accept: text/markdown).
//
// Markup hooks for pages that need help reading well as text:
//   data-llm-skip           leave this element out
//   data-llm-text="..."     use this text instead of the element's contents
//   data-llm-heading="..."  put a heading with this text before the element
// Anything aria-hidden="true", plus scripts, styles, SVGs and buttons, is
// always left out. Only <main> and the page's <footer> are converted.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import TurndownService from 'turndown';

/** dist-relative paths of every built page, e.g. "finnear/index.html" */
async function findPages(root, dir = root) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '_astro') out.push(...(await findPages(root, full)));
    } else if (entry.name === 'index.html') {
      out.push(relative(root, full).split(sep).join('/'));
    }
  }
  return out;
}

function createTurndown() {
  const td = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '_',
  });
  // The generated "# Title" line is the document's h1, so page headings move
  // down one level. Line breaks inside a heading become spaces.
  td.addRule('heading', {
    filter: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
    replacement(content, node) {
      const level = Math.min(Number(node.nodeName.charAt(1)) + 1, 6);
      const text = content.replace(/\\?\n|\s+/g, ' ').trim();
      return text ? `\n\n${'#'.repeat(level)} ${text}\n\n` : '';
    },
  });
  return td;
}

/** Strips the page down to what is worth reading and makes URLs absolute. */
function clean(document, site) {
  const abs = (url) => new URL(url, site).href;

  for (const el of document.querySelectorAll('[data-llm-text]')) {
    el.textContent = el.getAttribute('data-llm-text');
  }
  for (const el of document.querySelectorAll('[data-llm-heading]')) {
    const h = document.createElement('h3');
    h.textContent = el.getAttribute('data-llm-heading');
    el.parentNode.insertBefore(h, el);
  }
  for (const el of document.querySelectorAll(
    'script, style, noscript, template, svg, button, iframe, [aria-hidden="true"], [data-llm-skip]',
  )) {
    el.remove();
  }
  // Link bars (e.g. the social links) read better as a list, one per line.
  for (const nav of document.querySelectorAll('nav')) {
    const ul = document.createElement('ul');
    for (const a of nav.querySelectorAll('a')) {
      const li = document.createElement('li');
      li.appendChild(a);
      ul.appendChild(li);
    }
    nav.replaceWith(ul);
  }
  for (const img of document.querySelectorAll('img')) {
    if (!img.getAttribute('alt')?.trim()) img.remove();
    else img.setAttribute('src', abs(img.getAttribute('src')));
  }
  for (const a of document.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (!a.textContent.trim()) a.remove();
    else if (href.startsWith('#')) a.replaceWith(...a.childNodes);
    else if (!/^[a-z]+:/i.test(href)) a.setAttribute('href', abs(href));
  }
}

function toMarkdown(html, { site, path, td }) {
  const { document } = parseHTML(html);
  const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
  const title = document.querySelector('title')?.textContent.trim() ?? '';
  const description = meta('description').trim();
  const noindex = meta('robots').includes('noindex');
  const url = new URL(path, site).href;

  clean(document, site);
  const parts = [...document.querySelectorAll('main, footer')].filter(
    (el) => !el.parentElement?.closest('main, footer'),
  );
  const body = td
    .turndown(parts.map((el) => el.outerHTML).join('\n'))
    .replace(/^([ \t]*)-[ \t]+/gm, '$1- ')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const head = [`# ${title}`, description && `> ${description}`, `Page: ${url}`]
    .filter(Boolean)
    .join('\n\n');
  return { title, description, noindex, url, markdown: `${head}\n\n${body}\n` };
}

export default function llms() {
  let site;
  return {
    name: 'llms',
    hooks: {
      'astro:config:done': ({ config }) => {
        site = config.site;
      },
      'astro:build:done': async ({ dir, logger }) => {
        if (!site) throw new Error('llms integration needs `site` set in astro.config.mjs');
        const root = fileURLToPath(dir);
        const td = createTurndown();
        const pages = [];

        for (const file of await findPages(root)) {
          const slug = dirname(file) === '.' ? '' : dirname(file);
          const path = slug ? `/${slug}` : '/';
          const page = toMarkdown(await readFile(join(root, file), 'utf8'), { site, path, td });
          pages.push({ ...page, slug });

          const mdFile = join(root, `${slug || 'index'}.md`);
          await mkdir(dirname(mdFile), { recursive: true });
          await writeFile(mdFile, page.markdown);
          if (slug) await writeFile(join(root, slug, 'llms.txt'), page.markdown);
        }

        // Home first, then the rest. Job pages are noindex, so they stay out.
        const full = pages
          .filter((p) => !p.noindex)
          .sort((a, b) => (a.slug === '' ? -1 : b.slug === '' ? 1 : a.slug.localeCompare(b.slug)))
          .map((p) => p.markdown.trim())
          .join('\n\n---\n\n');
        await writeFile(join(root, 'llms-full.txt'), `${full}\n`);

        logger.info(`wrote Markdown for ${pages.length} pages and llms-full.txt`);
      },
    },
  };
}
