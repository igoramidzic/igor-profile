import { Shimmer } from '@/components/ai-elements/shimmer';
import { Button } from '@/components/ui/button';
import { ConvexProvider, type ConvexReactClient } from 'convex/react';
import {
  Component,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ChatComposer } from '../ChatComposer';
import { ChatMessages } from '../ChatMessages';
import { createConvexClient } from '../convex';
import { Icon } from '../Icon';
import { useChat } from '../use-chat';
import { holdLayout } from './morph';
import { rememberOpen, wasExpanded, wasOpen } from './open-state';
import { type Receded, recedePage } from './recede';
import type { PopupConfig } from './config';
import { type Theme, themeStyle } from './theme';

// The site's chat: a button in the bottom right corner of every page that
// opens a chat window (a bottom sheet on phones). On a company's application
// page the agent is also told which company's page it is on, and that page
// keeps its own conversation.

/** How far to lift the launcher so it clears a bar the page pins to the bottom of the screen. */
function useLift(root: React.RefObject<HTMLElement | null>): number {
  const [lift, setLift] = useState(0);

  useEffect(() => {
    const host = (root.current?.getRootNode() as ShadowRoot | undefined)?.host;
    let frame = 0;

    const measure = () => {
      frame = 0;
      let next = 0;
      // What sits under the launcher's spot, ignoring the chat itself.
      for (const element of document.elementsFromPoint(innerWidth - 48, innerHeight - 28)) {
        if (element === host) continue;
        for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
          const position = getComputedStyle(node).position;
          if (position !== 'fixed' && position !== 'sticky') continue;
          const rect = node.getBoundingClientRect();
          const pinnedToBottom = rect.bottom >= innerHeight - 2 && rect.top > innerHeight / 2;
          if (pinnedToBottom && rect.height <= 160) next = innerHeight - rect.top + 8;
          break;
        }
        if (next) break;
      }
      setLift(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', schedule);
      removeEventListener('resize', schedule);
    };
  }, [root]);

  return lift;
}

/** If the chat cannot load (say, the backend does not know this page yet), the page simply has no chat. */
class Quiet extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function ChatPopup({ config, theme }: { config: PopupConfig; theme: Theme }) {
  const restored = useRef(wasOpen(config.key)).current;
  const [open, setOpen] = useState(restored);
  // Set the first time the visitor reaches for the chat; the backend is not contacted before that.
  const [client, setClient] = useState<ConvexReactClient | null>(() =>
    restored ? createConvexClient() : null,
  );
  const [ready, setReady] = useState(false);
  const [instant, setInstant] = useState(restored);
  const [openedByVisitor, setOpenedByVisitor] = useState(0);
  const [failed, setFailed] = useState(false);
  // Expanded: the chat grows into a large card and the page steps back behind it.
  const [expanded, setExpanded] = useState(() => restored && wasExpanded(config.key));

  const root = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const lift = useLift(root);

  // Show the launcher only once the page's own fonts are in, so it never flashes in a fallback face.
  useEffect(() => {
    let cancelled = false;
    const show = () => !cancelled && setReady(true);
    const timer = setTimeout(show, 1500);
    document.fonts?.ready.then(show, show);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const warmUp = useCallback(() => setClient((current) => current ?? createConvexClient()), []);

  const openChat = () => {
    warmUp();
    setInstant(false);
    setOpenedByVisitor((count) => count + 1);
    setOpen(true);
  };
  // Ends the text hold of a size change that is still under way (see morph.ts).
  const endHold = useRef<(() => void) | null>(null);
  const closeChat = useCallback(() => {
    setInstant(false);
    endHold.current?.();
    setExpanded(false);
    setOpen(false);
    launcher.current?.focus({ preventScroll: true });
  }, []);
  /** Grow into the expanded card or shrink back, with the text held still while the window moves. */
  const changeExpanded = useCallback((next: boolean) => {
    setInstant(false);
    endHold.current?.();
    const animated = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    endHold.current = root.current && animated ? holdLayout(root.current, next) : null;
    setExpanded(next);
  }, []);
  const toggleExpanded = () => changeExpanded(!expanded);

  // Escape steps back one level: out of the expanded view first, then closed.
  useEffect(() => {
    rememberOpen(config.key, open, expanded);
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (expanded) changeExpanded(false);
      else closeChat();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, expanded, config.key, closeChat, changeExpanded]);

  // The page steps back while the chat is expanded (see recede.ts).
  const showExpanded = open && expanded;
  const instantRef = useRef(instant);
  instantRef.current = instant;
  useEffect(() => {
    if (!showExpanded) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let receded: Receded | null = null;
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      receded = recedePage({
        backdrop: theme.scheme === 'dark' ? '#000000' : '#0e0e10',
        pageBackground: theme.bg,
        animate: !instantRef.current && !still,
      });
    };
    // Brought back by a reload: wait for the page to finish laying out, so the
    // effect is measured against the page as it will stay.
    if (instantRef.current && document.readyState !== 'complete') {
      addEventListener('load', start, { once: true });
    } else start();

    // The sheet on phones is already full screen; expanded is for larger windows.
    const narrow = matchMedia('(max-width: 560px)');
    const onNarrow = () => narrow.matches && setExpanded(false);
    narrow.addEventListener('change', onNarrow);
    onNarrow();

    // Wheeling over the chat must not scroll the page behind it. The message
    // list and the text box scroll themselves and stop at their ends.
    const element = root.current;
    const onWheel = (event: Event) => {
      const scrolls = event
        .composedPath()
        .some((node) => node instanceof Element && node.matches('.chat-scroll, .chat-thinking, textarea'));
      if (!scrolls) event.preventDefault();
    };
    element?.addEventListener('wheel', onWheel, { passive: false });
    element?.addEventListener('touchmove', onWheel, { passive: false });

    return () => {
      cancelled = true;
      removeEventListener('load', start);
      narrow.removeEventListener('change', onNarrow);
      element?.removeEventListener('wheel', onWheel);
      element?.removeEventListener('touchmove', onWheel);
      receded?.release(!still);
    };
  }, [showExpanded, theme.scheme, theme.bg]);

  if (failed) return null;

  return (
    <div
      className="igor-chat"
      data-expanded={showExpanded ? '' : undefined}
      data-instant={instant ? '' : undefined}
      data-open={open ? '' : undefined}
      data-scheme={theme.scheme}
      ref={root}
      style={{ ...themeStyle(theme), '--chat-lift': `${lift}px` } as CSSProperties}
    >
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        className="chat-launcher"
        data-ready={ready}
        onClick={openChat}
        onFocus={warmUp}
        onPointerEnter={warmUp}
        ref={launcher}
        type="button"
      >
        <span className="chat-live-dot" />
        Ask my agent
      </button>

      <div className="chat-backdrop" data-state={open ? 'open' : 'closed'} onClick={closeChat} />
      {/* Expanded: a shadow and a dimming over the page behind, and a layer over
          the whole screen for the click that brings the chat back to its corner. */}
      <div className="chat-page-shade" />
      <div className="chat-page-catch" onClick={toggleExpanded} />

      <div
        aria-label="Chat with Igor's agent"
        className="chat-popup"
        data-state={open ? 'open' : 'closed'}
        inert={!open}
        role="dialog"
      >
        {client && (
          <Quiet onError={() => setFailed(true)}>
            <ConvexProvider client={client}>
              <PopupChat
                config={config}
                expanded={showExpanded}
                focusOnOpen={openedByVisitor}
                onClose={closeChat}
                onToggleExpanded={toggleExpanded}
                open={open}
              />
            </ConvexProvider>
          </Quiet>
        )}
      </div>
    </div>
  );
}

function PopupChat({
  config,
  open,
  expanded,
  focusOnOpen,
  onClose,
  onToggleExpanded,
}: {
  config: PopupConfig;
  open: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  /** Counts the times the visitor opened the window; each one moves focus to the text box. */
  focusOnOpen: number;
  onClose: () => void;
}) {
  const chat = useChat(config.page?.slug);
  const loaded = chat.thread !== undefined;

  // Typing can start right away. Not on touch screens, where focus would cover
  // half the sheet with the keyboard before the visitor has read anything.
  useEffect(() => {
    if (!focusOnOpen || !open || !loaded || matchMedia('(pointer: coarse)').matches) return;
    const timer = setTimeout(() => chat.textarea.current?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(timer);
    // Only when the window is opened, or the conversation finishes loading after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOnOpen, open, loaded]);

  return (
    <>
      <header className="flex items-start gap-3 border-border border-b px-4 pt-4 pb-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2.5 font-semibold text-base tracking-tight">
            <span className="chat-live-dot" />
            Ask my agent
          </h2>
          <p className="chat-hold mt-1 text-[0.8125rem] text-muted-foreground leading-snug">
            {config.subtitle}
          </p>
        </div>
        <div className="-mt-1 -mr-1.5 flex shrink-0 items-center gap-0.5">
          {chat.messages.length > 0 && (
            <Button
              aria-label="New chat"
              onClick={chat.startOver}
              size="icon-sm"
              title="New chat"
              variant="ghost"
            >
              <Icon name="plus" size={15} />
            </Button>
          )}
          <Button
            aria-label={expanded ? 'Shrink the chat' : 'Expand the chat'}
            className="chat-expand"
            onClick={onToggleExpanded}
            size="icon-sm"
            title={expanded ? 'Shrink' : 'Expand'}
            variant="ghost"
          >
            <Icon name={expanded ? 'collapse' : 'expand'} size={15} />
          </Button>
          <Button aria-label="Close chat" onClick={onClose} size="icon-sm" title="Close" variant="ghost">
            <Icon name="xmark" size={15} />
          </Button>
        </div>
      </header>

      {chat.loading ? (
        <div className="min-h-0 flex-1 px-4 pt-4 text-sm">
          <Shimmer as="span" duration={1.4}>
            Loading your conversation
          </Shimmer>
        </div>
      ) : chat.messages.length === 0 ? (
        <div className="chat-scroll min-h-0 flex-1 overflow-y-auto">
          <div className="chat-column flex min-h-full flex-col px-3 pb-3">
          <div className="flex flex-1 flex-col justify-center px-1.5 py-6">
            <p className="font-semibold text-[1.3125rem] leading-tight tracking-tight">
              {config.greeting}
            </p>
            <p className="mt-2 text-[0.9375rem] text-ink-dim leading-relaxed">
              {config.blurb}
            </p>
          </div>
          {/* Keyed so the rows animate in again each time the window is opened. */}
          <div className="flex flex-col gap-1.5" key={focusOnOpen}>
            {config.suggestions.map((suggestion, index) => (
              <button
                className="group fade-in-0 slide-in-from-bottom-2 flex w-full animate-in cursor-pointer items-center gap-2.5 rounded-xl border border-border px-3 py-2.5 text-left text-foreground text-sm transition-colors duration-300 fill-mode-backwards hover:border-input hover:bg-secondary disabled:pointer-events-none"
                disabled={!loaded}
                key={suggestion.label}
                onClick={() => {
                  if (!suggestion.fill) return chat.submit(suggestion.prompt);
                  chat.setInput(suggestion.prompt);
                  chat.textarea.current?.focus();
                }}
                style={{ animationDelay: `${90 + index * 55}ms` }}
                type="button"
              >
                <Icon className="shrink-0 text-muted-foreground" name={suggestion.icon} size={15} />
                <span className="min-w-0 flex-1">{suggestion.label}</span>
                <Icon
                  className="-translate-x-1 shrink-0 text-muted-foreground opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
                  name="arrowRight"
                  size={13}
                />
              </button>
            ))}
          </div>
          </div>
        </div>
      ) : (
        <ChatMessages chat={chat} className="min-h-0 flex-1" contentClassName="chat-column px-4 py-4" />
      )}

      <div className="chat-column w-full px-3 pb-3">
        <ChatComposer
          chat={chat}
          hint={false}
          placeholder={config.placeholder}
        />
        <p className="px-1 pt-2 text-center text-[0.6875rem] text-muted-foreground leading-snug">
          AI-generated, and can be wrong. This conversation is saved for when you come back.
        </p>
      </div>
    </>
  );
}
