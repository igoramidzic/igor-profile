// /llms.txt: a short, curated Markdown index of the site for AI tools
// (format: https://llmstxt.org). Each link points at a page's Markdown twin,
// which integrations/llms.mjs generates from the built HTML.
import type { APIRoute } from 'astro';
import { orgs, site, socials } from '../data/profile';

export const GET: APIRoute = ({ site: base }) => {
  const url = (path: string) => new URL(path, base).href;
  const org = (o: (typeof orgs)[string]) =>
    `- [${o.label}](${url(`/${o.slug}.md`)}): ${o.role}, ${o.period}. ${o.summary}`;
  const education = ['usf'];

  const text = `# ${site.name}

> ${site.description}

Senior software engineer with nearly a decade of full-stack experience, strongest on the frontend (TypeScript, Angular, React). Works through AI coding agents: decides what should exist, gives the agents context, reviews their work, and steers. At KeyBank, building an internal AI agent platform (React app; TypeScript, Express, Postgres, and Google ADK backend). On the side, building Finnear (https://finnear.app), a personal finance app with an MCP server for AI assistants.

Every page on this site has a Markdown version at the same URL plus \`.md\` (for example ${url('/finnear.md')}). Requests sent with \`Accept: text/markdown\` get it at the normal URL.

## About

- [About me](${url('/index.md')}): Background, current work, and how I build software with AI agents.

## Work and projects

${Object.values(orgs)
  .filter((o) => !education.includes(o.slug))
  .map(org)
  .join('\n')}

## Education

${education.map((slug) => org(orgs[slug])).join('\n')}

## Contact

${socials.map((s) => `- [${s.name}](${s.url})`).join('\n')}

## Optional

- [Everything in one file](${url('/llms-full.txt')}): The full text of every page above.
`;

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
