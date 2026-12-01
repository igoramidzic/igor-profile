import { useEffect, useRef, useState } from 'react';

/**
 * Reveals `text` a few characters per frame instead of in the chunks it
 * arrives in (the backend saves the reply several times a second), so a
 * streaming answer reads like typing.
 *
 * Text that is already there when the component mounts is shown at once:
 * finished messages, and a reply picked up mid-stream after a reload.
 */
export function useSmoothText(text: string, streaming: boolean, fromStart = false): string {
  // `fromStart` is for text that was held back for a moment and should type in whole.
  const initial = fromStart && streaming ? 0 : text.length;
  const [shown, setShown] = useState(initial);
  const shownRef = useRef(initial);

  useEffect(() => {
    if (!streaming || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownRef.current = text.length;
      setShown(text.length);
      return;
    }
    let frame = 0;
    const tick = () => {
      const remaining = text.length - shownRef.current;
      if (remaining <= 0) return;
      // Faster the further behind it is, so it never lags the real stream by much.
      shownRef.current += Math.max(1, Math.ceil(remaining / 14));
      setShown(shownRef.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, streaming]);

  return shown >= text.length ? text : text.slice(0, shown);
}
