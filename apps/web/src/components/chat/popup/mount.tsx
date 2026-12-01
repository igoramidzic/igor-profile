import widgetCss from '@/styles/widget.css?inline';
import { createRoot } from 'react-dom/client';
import { CONVEX_URL } from '../convex';
import { ChatPopup } from './ChatPopup';
import { configFor } from './config';
import { detectTheme, homeTheme } from './theme';

// Puts the popup chat on the page, inside a shadow root.
//
// The shadow root is what lets one chat sit on every page, thirty of them
// styled after thirty different companies: a page's own rules for `a`, `button`, `p` and so on cannot reach in,
// and the chat's stylesheet (Tailwind's reset included) cannot leak out.

/**
 * Tailwind declares its internal variables (`--tw-shadow`, `--tw-ring-color`
 * ...) with `@property`, and browsers ignore `@property` inside a shadow
 * root. Without those declarations, shadows, rings and transforms silently
 * stop working. Registering the same rules on the document fixes that: a
 * registered property applies everywhere, shadow roots included, and the
 * names are Tailwind's own, so pages that do not use Tailwind are unaffected.
 */
function registerProperties(css: string): void {
  const rules = css.match(/@property\s+--[\w-]+\s*\{[^}]*\}/g);
  if (!rules || document.querySelector('style[data-igor-chat]')) return;
  const style = document.createElement('style');
  style.dataset.igorChat = '';
  style.textContent = rules.join('\n');
  document.head.appendChild(style);
}

/** `slug` is the page's path without slashes; the home page is the empty string. */
export function mount(slug: string): void {
  // No backend to talk to (a build without one): the site simply has no chat.
  if (!CONVEX_URL || document.querySelector('igor-chat')) return;
  const config = configFor(slug);

  // A custom tag, so the page's rules for `div` and friends do not match it.
  const host = document.createElement('igor-chat');
  // Zero-sized and fixed: it takes no room in the page, and everything inside
  // positions itself against the viewport.
  host.style.cssText =
    'all:initial;display:block;position:fixed;right:0;bottom:0;width:0;height:0;z-index:2147483000;';
  const shadow = host.attachShadow({ mode: 'open' });

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(widgetCss);
  shadow.adoptedStyleSheets = [sheet];
  registerProperties(widgetCss);

  const container = document.createElement('div');
  shadow.appendChild(container);
  // Beside <body>, not inside it: the expanded view scales <body>, and a
  // transform on an ancestor would break the popup's fixed positioning.
  document.documentElement.appendChild(host);

  createRoot(container).render(
    <ChatPopup
      config={config}
      // A company page gets that page's look; every other page is the site's own.
      theme={config.page ? detectTheme(slug, host) : homeTheme()}
    />,
  );
}
