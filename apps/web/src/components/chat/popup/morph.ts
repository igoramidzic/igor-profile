// Keeps the chat's text still while the window changes size.
//
// Expanding and shrinking animate the window's width for half a second. Left
// alone, every line of text re-wraps on every frame of that, so the words
// visibly shuffle about as they chase the moving edge. Instead, the text
// columns are pinned to the width they have now, centered in the moving window,
// and cross-fade once into the width they will end up with. The window moves;
// the text only ever changes layout while it is invisible.

/** What is held: the message and composer columns, and the header's subtitle. */
const HELD = '.chat-column, .chat-hold';

/** Matches --chat-grow in widget.css, plus a frame. */
const GROW_MS = 520;

function pin(element: HTMLElement, width: number): void {
  element.style.width = `${width}px`;
  element.style.maxWidth = 'none';
  element.style.flex = 'none';
  if (element.matches('.chat-column')) element.style.marginInline = 'auto';
}

function unpin(element: HTMLElement): void {
  for (const property of ['width', 'max-width', 'flex', 'margin-inline']) {
    element.style.removeProperty(property);
  }
}

/**
 * Call just before switching the chat to (`expanding`) or from the expanded
 * size. `root` is the `.igor-chat` element. Returns a function that ends the
 * hold at once, for when another change interrupts this one.
 */
export function holdLayout(root: HTMLElement, expanding: boolean): () => void {
  const held = Array.from(root.querySelectorAll<HTMLElement>(HELD));
  const from = held.map((element) => element.getBoundingClientRect().width);

  // Find out how wide each column will be at the other size: switch to it with
  // transitions off, measure, and switch back, all before the browser paints.
  for (const element of held) unpin(element);
  const wasInstant = root.hasAttribute('data-instant');
  root.setAttribute('data-instant', '');
  root.toggleAttribute('data-expanded', expanding);
  const to = held.map((element) => element.getBoundingClientRect().width);
  root.toggleAttribute('data-expanded', !expanding);
  void root.offsetWidth;
  if (!wasInstant) root.removeAttribute('data-instant');

  held.forEach((element, index) => pin(element, from[index]));
  const timers: ReturnType<typeof setTimeout>[] = [];
  const swap = () => {
    held.forEach((element, index) => pin(element, to[index]));
    root.dataset.morph = 'in';
  };

  if (expanding) {
    // The narrow text rides along for a moment, then gives way to the wide
    // layout once the window has opened up enough to hold it.
    root.dataset.morph = 'hold';
    timers.push(setTimeout(() => (root.dataset.morph = 'out'), 70));
    timers.push(setTimeout(swap, 190));
  } else {
    // The wide text would be cut off by the closing window, so it goes first
    // and the narrow layout fades in as the window comes down around it.
    root.dataset.morph = 'out';
    timers.push(setTimeout(swap, 110));
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const timer of timers) clearTimeout(timer);
    for (const element of held) unpin(element);
    delete root.dataset.morph;
  };
  timers.push(setTimeout(release, GROW_MS));
  return release;
}
