// Serves the static site in dist/ (bound as env.ASSETS), with one addition for
// AI tools: a request for a page that prefers Markdown (Accept: text/markdown)
// gets the page's Markdown twin instead of HTML, at the same URL. So an agent
// fetching amidzic.me/linear reads /linear.md without having to know it exists.
// Browsers never ask for text/markdown, so people always get the HTML.
// The Markdown files are generated at build time by integrations/llms.mjs.

/** q-value the Accept header gives a media type, or 0 if it isn't accepted. */
function quality(accept, type) {
  let best = 0;
  for (const part of accept.split(',')) {
    const [range, ...params] = part.trim().toLowerCase().split(';');
    if (range.trim() !== type) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    best = Math.max(best, q ? Number(q.slice(2)) || 0 : 1);
  }
  return best;
}

function prefersMarkdown(request) {
  const accept = request.headers.get('Accept') ?? '';
  const md = quality(accept, 'text/markdown');
  return md > 0 && md >= quality(accept, 'text/html');
}

/** "/linear/" -> "/linear.md", "/" -> "/index.md" */
const markdownPath = (pathname) => `${pathname.replace(/\/+$/, '') || '/index'}.md`;

function withHeaders(response, headers) {
  const out = new Response(response.body, response);
  for (const [key, value] of Object.entries(headers)) out.headers.set(key, value);
  return out;
}

// PostHog analytics go through this Worker (see integrations/posthog.mjs) so
// ad blockers, which block requests to posthog.com, don't drop the events.
// The prefix is deliberately bland: blockers also match paths like /ingest.
const RELAY_PREFIX = '/_r';
const POSTHOG_API = 'us.i.posthog.com';
const POSTHOG_ASSETS = 'us-assets.i.posthog.com';

/** Forward /_r/... to PostHog: scripts from the assets host, events to the API. */
async function relay(request, url) {
  const path = url.pathname.slice(RELAY_PREFIX.length) || '/';
  const host = path.startsWith('/static/') ? POSTHOG_ASSETS : POSTHOG_API;
  const target = new URL(path + url.search, `https://${host}`);

  const headers = new Headers(request.headers);
  headers.set('Host', host);
  headers.delete('Cookie'); // amidzic.me cookies are none of PostHog's business
  // Without this PostHog would geolocate every visitor to a Cloudflare server.
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) headers.set('X-Forwarded-For', ip);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  return fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === RELAY_PREFIX || url.pathname.startsWith(`${RELAY_PREFIX}/`)) {
      return relay(request, url);
    }
    const readable = request.method === 'GET' || request.method === 'HEAD';
    // Page URLs have no file extension: /, /linear, /linear/
    const isPage = readable && !/\.[a-z0-9]+$/i.test(url.pathname);

    if (isPage && prefersMarkdown(request)) {
      const md = await env.ASSETS.fetch(new Request(new URL(markdownPath(url.pathname), url), request));
      if (md.ok) {
        return withHeaders(md, {
          'Content-Type': 'text/markdown; charset=utf-8',
          'X-Robots-Tag': 'noindex',
          Vary: 'Accept',
        });
      }
    }

    const response = await env.ASSETS.fetch(request);
    // A page that doesn't exist, like amidzic.me/<company-without-a-page>,
    // goes to the home page. 302 so a page added later for that slug takes over.
    if (isPage && response.status === 404 && url.pathname !== '/') {
      return Response.redirect(new URL('/', url), 302);
    }
    if (!response.ok) return response;

    if (isPage) {
      return withHeaders(response, {
        Vary: 'Accept',
        Link: `<${markdownPath(url.pathname)}>; rel="alternate"; type="text/markdown"`,
      });
    }
    // Astro fingerprints everything in /_astro/ (CSS, fonts, JS), so a file there
    // never changes. Caching it for a year means repeat visits read fonts from
    // the browser cache instead of revalidating them, so nothing flashes.
    if (url.pathname.startsWith('/_astro/')) {
      return withHeaders(response, { 'Cache-Control': 'public, max-age=31536000, immutable' });
    }
    if (url.pathname.endsWith('.md')) {
      // The HTML pages are what search engines should list, not their twins.
      return withHeaders(response, {
        'Content-Type': 'text/markdown; charset=utf-8',
        'X-Robots-Tag': 'noindex',
      });
    }
    if (url.pathname.endsWith('/llms.txt') || url.pathname === '/llms-full.txt') {
      return withHeaders(response, {
        'Content-Type': 'text/plain; charset=utf-8',
        ...(url.pathname === '/llms.txt' ? {} : { 'X-Robots-Tag': 'noindex' }),
      });
    }
    return response;
  },
};
