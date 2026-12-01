// The depth effect behind the expanded chat: the page shrinks back a little,
// with rounded corners, onto a dark backdrop, like the card behind an iOS
// sheet. The chat's own stylesheet draws the shadow and the dimming on top
// (`.chat-page-shade` in widget.css); this file does the part that has to
// touch the page itself.
//
// How it works, and why it is this careful:
//
// - <body> is scaled, around the centre of what is on screen, and clipped to
//   exactly what is on screen. The clip is what makes it a card: without it
//   only the left and right edges of a long page would pull in.
// - The popup's host element is a sibling of <body>, not a child, because a
//   transform on an ancestor would turn the popup's `position: fixed` into
//   `absolute`.
// - That same rule applies to the page's own fixed elements (sticky navs are
//   fine; fixed headers are not): once <body> has a transform they are placed
//   against <body> instead of the screen and would jump. So each one is
//   measured before and after, and nudged back to where it was.
// - The page must not scroll while it is a card. Changing `overflow` on <html>
//   would reflow pages that set overflow on <body>, so scrolling is undone
//   instead of prevented, and <body> is made inert.
// - Every style set here is recorded and put back exactly on release.

const SCALE = 0.93;
const RADIUS_PX = 22;
export const RECEDE_MS = 500;
export const RECEDE_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

export interface Receded {
  /** Brings the page back, animated or at once, and removes everything this added. */
  release(animate: boolean): void;
}

// A page that is still animating back when it is asked to recede again.
let finishPending: (() => void) | null = null;

export function recedePage(options: { backdrop: string; pageBackground: string; animate: boolean }): Receded {
  finishPending?.();

  const html = document.documentElement;
  const body = document.body;
  const saved: { element: HTMLElement; property: string; value: string; priority: string }[] = [];
  // Elements that had no style attribute at all, so it can be taken off again rather than left empty.
  const unstyled = new Set<HTMLElement>();
  const set = (element: HTMLElement, property: string, value: string, priority = '') => {
    if (!element.hasAttribute('style')) unstyled.add(element);
    saved.push({
      element,
      property,
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property),
    });
    element.style.setProperty(property, value, priority);
  };
  const restoreStyles = () => {
    for (const entry of saved.reverse()) {
      if (entry.value) entry.element.style.setProperty(entry.property, entry.value, entry.priority);
      else entry.element.style.removeProperty(entry.property);
    }
    saved.length = 0;
    for (const element of unstyled) {
      if (element.getAttribute('style') === '') element.removeAttribute('style');
    }
    unstyled.clear();
  };

  let scrollLeft = 0;
  let scrollTop = 0;
  let clip = (_radius: number) => '';
  const wasInert = body.inert;

  const apply = (animate: boolean) => {
    scrollLeft = scrollX;
    scrollTop = scrollY;
    const viewWidth = html.clientWidth;
    const viewHeight = html.clientHeight;

    // Elements placed against the screen (or the page as a whole) rather than
    // an ancestor: the ones a transform on <body> would move.
    const anchored: { element: HTMLElement; rect: DOMRect }[] = [];
    for (const element of body.querySelectorAll<HTMLElement>('*')) {
      if (!(element instanceof HTMLElement)) continue;
      const position = getComputedStyle(element).position;
      if (position !== 'fixed' && !(position === 'absolute' && element.offsetParent === body)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) anchored.push({ element, rect });
    }

    const box = body.getBoundingClientRect();
    const bodyStyle = getComputedStyle(body);

    // The backdrop goes on <html>. A page's background usually reaches the
    // screen edges by spilling over from <body>, which stops once <html> has
    // its own, so make sure <body> carries the page's color itself.
    if (bodyStyle.backgroundColor === 'rgba(0, 0, 0, 0)' && bodyStyle.backgroundImage === 'none') {
      set(body, 'background-color', options.pageBackground);
    }
    if (box.bottom < viewHeight) set(body, 'min-height', `${viewHeight - box.top}px`);
    set(html, 'background', options.backdrop, 'important');

    // An identity transform first: it already changes what fixed elements are
    // placed against, so they can be measured and corrected before anything moves.
    set(body, 'transition', 'none');
    set(body, 'transform', 'scale(1)');
    for (const { element, rect } of anchored) {
      let now = element.getBoundingClientRect();
      if (Math.abs(now.width - rect.width) > 0.5 || Math.abs(now.height - rect.height) > 0.5) {
        set(element, 'box-sizing', 'border-box', 'important');
        set(element, 'width', `${rect.width}px`, 'important');
        set(element, 'height', `${rect.height}px`, 'important');
        now = element.getBoundingClientRect();
      }
      const dx = rect.left - now.left;
      const dy = rect.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      const [x = 0, y = 0] = getComputedStyle(element).translate.split(' ').map((part) => parseFloat(part) || 0);
      set(element, 'translate', `${x + dx}px ${y + dy}px`, 'important');
    }

    const after = body.getBoundingClientRect();
    const inset = [-after.top, after.right - viewWidth, after.bottom - viewHeight, -after.left]
      .map((value) => `${Math.max(0, value)}px`)
      .join(' ');
    clip = (radius) => `inset(${inset} round ${radius}px)`;
    set(body, 'transform-origin', `${viewWidth / 2 - after.left}px ${viewHeight / 2 - after.top}px`);
    set(body, 'clip-path', clip(0));

    if (animate) {
      void body.offsetHeight; // Start the transition from the unscaled state.
      body.style.setProperty('transition', `transform ${RECEDE_MS}ms ${RECEDE_EASING}, clip-path ${RECEDE_MS}ms ${RECEDE_EASING}`);
    }
    body.style.setProperty('transform', `scale(${SCALE})`);
    body.style.setProperty('clip-path', clip(RADIUS_PX));
    body.inert = true;
  };

  const undo = () => {
    restoreStyles();
    body.inert = wasInert;
    if (scrollX !== scrollLeft || scrollY !== scrollTop) scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'instant' });
  };

  // While receded: the page stays where it was, and a change in the window or
  // the page's size is followed by doing the whole thing again from scratch.
  let redoing = false;
  const redo = () => {
    if (redoing) return;
    redoing = true;
    undo();
    apply(false);
    redoing = false;
  };
  const holdScroll = () => {
    if (!redoing && (scrollX !== scrollLeft || scrollY !== scrollTop)) {
      scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'instant' });
    }
  };
  let firstSize = true;
  const sizeWatcher = new ResizeObserver(() => {
    if (firstSize) firstSize = false;
    else redo();
  });

  apply(options.animate);
  addEventListener('scroll', holdScroll, { passive: true });
  addEventListener('resize', redo);
  sizeWatcher.observe(body);

  let released = false;
  return {
    release(animate) {
      if (released) return;
      released = true;
      removeEventListener('resize', redo);
      sizeWatcher.disconnect();

      const finish = () => {
        if (finishPending === finish) finishPending = null;
        clearTimeout(timer);
        removeEventListener('scroll', holdScroll);
        undo();
      };
      let timer: ReturnType<typeof setTimeout> | undefined;
      if (!animate) return finish();

      body.style.setProperty('transition', `transform ${RECEDE_MS}ms ${RECEDE_EASING}, clip-path ${RECEDE_MS}ms ${RECEDE_EASING}`);
      body.style.setProperty('transform', 'scale(1)');
      body.style.setProperty('clip-path', clip(0));
      finishPending = finish;
      timer = setTimeout(finish, RECEDE_MS + 40);
    },
  };
}
