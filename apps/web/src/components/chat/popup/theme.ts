// Works out what the popup should look like on the page it is on.
//
// The home page and the pages about my past work get the site's own theme.
// Every company page borrows that company's look, so there the popup reads the
// page's colors, font and corner radius at runtime: the page background and
// text color from <body>, and the accent and corner radius from the page's
// most common solid button. THEME_OVERRIDES fixes the pages where that guess
// picks badly.

export interface Theme {
  /** Page background. */
  bg: string;
  /** Body text color. */
  text: string;
  /** The page's signal color: live marks, spinners, focus rings. */
  accent: string;
  /** Solid buttons: the launcher and the send button. On company pages this is the accent. */
  primary: string;
  /** Text on the primary color. */
  primaryFg: string;
  /** The launcher's live dot, when it should differ from the launcher's text color. */
  dot?: string;
  /** Link color inside answers: the accent when it is readable on the panel, else the text color. */
  link: string;
  /** The page's body font stack. */
  font: string;
  /** Corner radius of the page's buttons in px; 999 for pills. */
  buttonRadius: number;
  scheme: 'light' | 'dark';
  /** Corrects for pages whose root font size is not 16px, since the chat is sized in rem. */
  zoom: number;
}

/**
 * Per-page corrections, by slug. Only list what detection gets wrong; anything
 * left out is still detected. Colors are any CSS color.
 */
export const THEME_OVERRIDES: Record<
  string,
  Partial<Pick<Theme, 'bg' | 'text' | 'accent' | 'font' | 'buttonRadius'>>
> = {};

/** The site's own look (styles/global.css): paper, ink, one green signal color. */
export function homeTheme(): Theme {
  return {
    bg: '#fbfaf7',
    text: '#17160f',
    accent: '#17804f',
    primary: '#17160f',
    primaryFg: '#fbfaf7',
    dot: '#3db87f',
    link: '#116640',
    font: getComputedStyle(document.body).fontFamily,
    buttonRadius: 999,
    scheme: 'light',
    zoom: 1,
  };
}

type Rgb = [number, number, number];

let probe: CanvasRenderingContext2D | null | undefined;

/** Any CSS color (rgb, oklch, color-mix, named ...) as sRGB with alpha, via a 1px canvas. */
function parseColor(color: string): { rgb: Rgb; alpha: number } | null {
  if (probe === undefined) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    probe = canvas.getContext('2d', { willReadFrequently: true });
  }
  if (!probe || !color) return null;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = '#000';
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  if (a === 0) return { rgb: [0, 0, 0], alpha: 0 };
  // The canvas stores premultiplied color; undo that for translucent values.
  const alpha = a / 255;
  return { rgb: [r / alpha, g / alpha, b / alpha].map((v) => Math.min(255, Math.round(v))) as Rgb, alpha };
}

function luminance([r, g, b]: Rgb): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio, 1 to 21. */
function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const css = ([r, g, b]: Rgb) => `rgb(${r}, ${g}, ${b})`;
const BLACK: Rgb = [17, 17, 17];
const WHITE: Rgb = [255, 255, 255];

/** The background a visitor actually sees behind the page: <body>'s, else <html>'s, else white. */
function pageBackground(): Rgb {
  for (const element of [document.body, document.documentElement]) {
    const color = parseColor(getComputedStyle(element).backgroundColor);
    if (color && color.alpha > 0.5) return color.rgb;
  }
  return WHITE;
}

/**
 * The page's primary button: the solid background color that the most
 * button-sized links and buttons share, and that stands out from the page.
 */
function primaryButton(bg: Rgb, host: Element): { color: Rgb; radius: number } | null {
  const tally = new Map<string, { color: Rgb; radius: number; count: number; order: number }>();
  let order = 0;
  for (const element of Array.from(document.querySelectorAll('a, button')).slice(0, 500)) {
    if (host.contains(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 56 || rect.width > 420 || rect.height < 26 || rect.height > 72) continue;
    const style = getComputedStyle(element);
    const color = parseColor(style.backgroundColor);
    if (!color || color.alpha < 0.9 || contrast(color.rgb, bg) < 1.6) continue;
    const key = color.rgb.join(',');
    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    const entry = tally.get(key);
    if (entry) entry.count += 1;
    else tally.set(key, { color: color.rgb, radius: radius >= rect.height / 2 - 1 ? 999 : radius, count: 1, order: order++ });
  }
  const best = [...tally.values()].sort((a, b) => b.count - a.count || a.order - b.order)[0];
  return best ? { color: best.color, radius: best.radius } : null;
}

export function detectTheme(slug: string, host: Element): Theme {
  const override = THEME_OVERRIDES[slug] ?? {};
  const body = getComputedStyle(document.body);

  const bg = (override.bg && parseColor(override.bg)?.rgb) || pageBackground();
  const scheme = luminance(bg) < 0.3 ? 'dark' : 'light';

  let text = (override.text && parseColor(override.text)?.rgb) || parseColor(body.color)?.rgb || BLACK;
  if (contrast(text, bg) < 4.5) text = scheme === 'dark' ? WHITE : BLACK;

  const button = primaryButton(bg, host);
  let accent = (override.accent && parseColor(override.accent)?.rgb) || button?.color || text;
  // A button color that barely shows on the page would make an invisible launcher.
  if (contrast(accent, bg) < 1.6) accent = text;
  const primaryFg = contrast(accent, WHITE) >= contrast(accent, BLACK) ? WHITE : BLACK;

  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  return {
    bg: css(bg),
    text: css(text),
    accent: css(accent),
    primary: css(accent),
    primaryFg: css(primaryFg),
    link: css(contrast(accent, bg) >= 4 ? accent : text),
    font: override.font ?? body.fontFamily,
    buttonRadius: override.buttonRadius ?? button?.radius ?? 999,
    scheme,
    zoom: Math.abs(rootPx - 16) > 0.5 ? 16 / rootPx : 1,
  };
}

/** The theme as CSS custom properties for the popup's root element (see widget.css). */
export function themeStyle(theme: Theme): Record<string, string | number> {
  // Square-cornered brands get a squarer popup; pill-button brands the round default.
  const round = theme.buttonRadius >= 999 ? 1 : Math.min(1, Math.max(0.2, theme.buttonRadius / 12));
  return {
    '--chat-bg': theme.bg,
    '--chat-text': theme.text,
    '--chat-accent': theme.accent,
    '--chat-primary': theme.primary,
    '--chat-primary-fg': theme.primaryFg,
    ...(theme.dot ? { '--chat-dot': theme.dot } : {}),
    '--chat-link': theme.link,
    '--chat-round': round,
    '--chat-pill': theme.buttonRadius >= 999 ? '999px' : `${Math.max(2, theme.buttonRadius)}px`,
    fontFamily: theme.font,
    ...(theme.zoom !== 1 ? { zoom: theme.zoom } : {}),
  };
}
