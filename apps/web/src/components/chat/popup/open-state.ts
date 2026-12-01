// Remembers that the popup was open on a page (and whether it was expanded),
// so a reload brings it back the way it was.

const KEY = 'amidzic.chat.open';
const EXPANDED = '|expanded';

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function wasOpen(key: string): boolean {
  const stored = read();
  return stored === key || stored === key + EXPANDED;
}

export function wasExpanded(key: string): boolean {
  return read() === key + EXPANDED;
}

export function rememberOpen(key: string, open: boolean, expanded = false): void {
  try {
    if (open) localStorage.setItem(KEY, expanded ? key + EXPANDED : key);
    else if (wasOpen(key)) localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked; the popup just starts closed next time.
  }
}
