// Runs on every page (injected by integrations/chat-widget.mjs) and is kept
// tiny on purpose: it loads the popup chat once the page has finished loading
// and the browser is idle. The chat itself (React, the Convex client, the UI)
// is in ./mount and only downloads then.
import { wasOpen } from './open-state';

const slug = location.pathname.replace(/^\/+|\/+$/g, '');

if (import.meta.env.DEV) {
  // Vite's React plugin expects a preamble that Astro only adds to pages with
  // islands. These pages have none, so stand in for it in dev.
  const dev = window as unknown as Record<string, unknown>;
  dev.$RefreshReg$ ??= () => {};
  dev.$RefreshSig$ ??= () => (type: unknown) => type;
  dev.__vite_plugin_react_preamble_installed__ = true;
}

const load = () => void import('./mount').then((module) => module.mount(slug));

const whenIdle = () =>
  'requestIdleCallback' in window
    ? requestIdleCallback(load, { timeout: 4000 })
    : setTimeout(load, 1200);

// A visitor who had the chat open before the reload gets it back right away.
if (wasOpen(slug || 'home')) load();
else if (document.readyState === 'complete') whenIdle();
else addEventListener('load', whenIdle, { once: true });
