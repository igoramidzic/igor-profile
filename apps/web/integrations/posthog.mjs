// PostHog web analytics: pageviews, page leaves, referrers, UTM tags, devices
// and locations for every page, in the "amidzic.me" project (id 777425).
//
// It is an integration rather than a tag in src/layouts/Base.astro because the
// company-styled pages (src/pages/<company>.astro) write their own <head>;
// injectScript puts the snippet in the head of every page, so new pages are
// covered without remembering to add it.
//
// The snippet only runs on amidzic.me, so `astro dev`, `astro preview` and
// `wrangler dev` never send events. The project token is public by design
// (PostHog's client tokens can only send events, not read them).
//
// Every event also carries `site_page` (the page's slug, or "home") and, on a
// company application page, `company` and `application_page: true`, so
// pageviews, chat events and the agent's LLM events can all be broken down by
// which application a visitor was looking at. The chat's own events are in
// src/components/chat/analytics.ts; the agent's are in
// packages/backend/convex/lib/analytics.ts.
import { fileURLToPath } from 'node:url';
import { findApplicationPages } from './chat-widget.mjs';

const TOKEN = 'phc_kWZSZ4una3XLZWVV2Kte9kJecP4PXAokKG3Q8JuXYta8';
// Events and the SDK go through the site's own Worker (worker/index.js,
// RELAY_PREFIX) instead of straight to posthog.com, so ad blockers let them by.
const API_HOST = '/_r';
const UI_HOST = 'https://us.posthog.com';

// PostHog's standard loader stub (queues calls until array.js loads).
const LOADER = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog&&window.posthog.__loaded)||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags onFeatureFlags onSessionId identify setPersonProperties group resetGroups reset get_distinct_id get_session_id alias set_config startSessionRecording stopSessionRecording captureException opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);`;

// Marking Igor's own browsers: opening amidzic.me/?internal=1 once in a browser
// identifies it as Igor with $internal_or_test_user, which puts it in the
// project's "Internal / Test users" cohort, so its visits drop out of the
// stats (filter test accounts). It sticks until that browser's cookies are
// cleared. The visit that opens the link isn't counted, and the parameter is
// removed from the address bar.
const INTERNAL_PARAM = 'internal';
const INTERNAL_ID = 'igor-amidzic';

const snippet = (pages) => `if (/(^|\\.)amidzic\\.me$/.test(location.hostname)) {
${LOADER}
var internalUrl = new URL(location.href);
var markInternal = internalUrl.searchParams.has(${JSON.stringify(INTERNAL_PARAM)});
var pageSlug = location.pathname.split('/').filter(Boolean).join('/');
var pageCompany = ${JSON.stringify(pages)}[pageSlug];
var pageProps = { site_page: pageSlug || 'home', application_page: Boolean(pageCompany) };
if (pageCompany) pageProps.company = pageCompany;
var config = {
  api_host: ${JSON.stringify(API_HOST)},
  ui_host: ${JSON.stringify(UI_HOST)},
  defaults: '2025-05-24',
  person_profiles: 'identified_only',
  // Registered before the first pageview is sent.
  loaded: function (ph) { ph.register(pageProps); },
};
if (markInternal) config.capture_pageview = false;
posthog.init(${JSON.stringify(TOKEN)}, config);
if (markInternal) {
  posthog.identify(${JSON.stringify(INTERNAL_ID)}, { $internal_or_test_user: true });
  internalUrl.searchParams.delete(${JSON.stringify(INTERNAL_PARAM)});
  history.replaceState(history.state, '', internalUrl.pathname + internalUrl.search + internalUrl.hash);
}
}`;

export default function posthog() {
  return {
    name: 'posthog',
    hooks: {
      'astro:config:setup': ({ config, injectScript }) => {
        const pages = Object.fromEntries(
          findApplicationPages(fileURLToPath(config.root)).map((page) => [page.slug, page.company]),
        );
        injectScript('head-inline', snippet(pages));
      },
    },
  };
}
