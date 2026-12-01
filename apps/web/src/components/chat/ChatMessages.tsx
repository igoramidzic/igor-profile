import { Message, MessageContent } from '@/components/ai-elements/message';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AssistantMessage } from './AssistantMessage';
import { Icon } from './Icon';
import type { ChatMessage } from './types';
import type { Chat } from './use-chat';

// The conversation so far, in a box that scrolls.
//
// It does not follow a reply as it streams. When the visitor sends a message,
// that message is scrolled to the top of the box once, and the reply then
// grows downward underneath it, so the beginning of a long answer stays where
// it can be read. A button appears when the reply runs past the bottom. The
// same goes for opening the chat on an existing conversation: it lands on the
// latest question, not at the very end of the answer.
//
// Pressing that button is the visitor asking for the end, so from then on the
// box stays at the end, also while the reply is still coming in, until they
// scroll it themselves.
//
// For a message to reach the top, there has to be something below it to scroll
// past, so the last turn is always at least as tall as the box (see
// `.chat-turn-last` in chat.css). A short answer just leaves the rest of the
// box empty, as it would anyway.

/** How long the box takes to glide to a new position. */
const GLIDE_MS = 450;

/** A visitor's message and the reply to it. */
interface Turn {
  /** Position of the turn's first message in the conversation, used as its key. */
  index: number;
  messages: { message: ChatMessage; index: number }[];
}

function toTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  messages.forEach((message, index) => {
    if (message.role === 'user' || turns.length === 0) turns.push({ index, messages: [] });
    turns.at(-1)?.messages.push({ message, index });
  });
  return turns;
}

export function ChatMessages({
  chat,
  className,
  contentClassName,
}: {
  chat: Chat;
  className?: string;
  contentClassName?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastTurn = useRef<HTMLDivElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);

  const turns = toTurns(chat.messages);
  const lastTurnKey = `${chat.generation}:${turns.at(-1)?.index}`;

  /** Where the box has to be scrolled for the latest question to sit at its top. */
  const anchorTop = () => {
    const turn = lastTurn.current;
    const inner = content.current;
    return turn && inner ? turn.offsetTop - parseFloat(getComputedStyle(inner).paddingTop) : 0;
  };
  // Where the box is kept: the latest question at its top, or the end of the
  // conversation once the visitor has asked for it with the button. It turns
  // null the moment the visitor scrolls by any means, and then nothing here
  // moves them.
  const hold = useRef<'question' | 'end' | null>('question');
  /** Where the box has to be scrolled to for what it is holding. */
  const holdTop = () => {
    const box = scroller.current;
    if (!box) return 0;
    return hold.current === 'end' ? box.scrollHeight - box.clientHeight : anchorTop();
  };
  // The animation frame of a glide that is still on its way, or 0.
  const glide = useRef(0);
  const stopGlide = () => {
    cancelAnimationFrame(glide.current);
    glide.current = 0;
  };
  /**
   * Scroll to what the box is holding, at once or in a short glide.
   *
   * The end does not stay put: a reply streams in below it, and the thinking
   * steps fold away when the answer starts, which shortens the conversation
   * and pulls the box back up, all the way to the question while the answer
   * is still short. That is why the box keeps following the end once the
   * visitor has asked for it, and why the glide is done here, aiming again on
   * every frame, rather than with the browser's smooth scrolling, which keeps
   * going to where the end was when it started.
   */
  const settle = (smooth: boolean) => {
    const box = scroller.current;
    if (!box) return;
    stopGlide();
    if (!smooth || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.scrollTo({ top: holdTop(), behavior: 'instant' });
      return;
    }
    const from = box.scrollTop;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / GLIDE_MS);
      const eased = 1 - (1 - progress) ** 3;
      box.scrollTo({ top: from + (holdTop() - from) * eased, behavior: 'instant' });
      glide.current = progress < 1 ? requestAnimationFrame(step) : 0;
    };
    glide.current = requestAnimationFrame(step);
  };

  // Bring the latest question to the top: at once when the conversation is
  // first shown, smoothly when the visitor has just sent it.
  const shownBefore = useRef(false);
  useLayoutEffect(() => {
    hold.current = 'question';
    settle(shownBefore.current);
    shownBefore.current = true;
  }, [lastTurnKey]);

  useEffect(() => {
    const box = scroller.current;
    const inner = content.current;
    if (!box || !inner) return;

    // Whether there is more of the reply below what is visible.
    const measure = () => setMoreBelow(box.scrollHeight - box.scrollTop - box.clientHeight > 32);
    // Scrolling the visitor does themselves: wheel, touch, keys, or dragging
    // the scrollbar (a press on the box itself rather than on its content).
    const release = (event: Event) => {
      if (event.type !== 'mousedown' || event.target === box) {
        hold.current = null;
        stopGlide();
      }
    };
    const userScrolls = ['wheel', 'touchmove', 'keydown', 'mousedown'] as const;
    // Earlier messages can change height after the fact (the chat being
    // expanded or shrunk rewraps them; Markdown rendering arrives late), which
    // moves the latest question, and a streaming reply moves the end. While the
    // box is still holding one of them, put it back. A glide under way aims at
    // it by itself.
    const onResize = () => {
      if (hold.current && !glide.current) box.scrollTo({ top: holdTop(), behavior: 'instant' });
      measure();
    };

    const contentWatcher = new ResizeObserver(onResize);
    const boxWatcher = new ResizeObserver(onResize);
    contentWatcher.observe(inner);
    boxWatcher.observe(box);
    box.addEventListener('scroll', measure, { passive: true });
    for (const type of userScrolls) box.addEventListener(type, release, { passive: true });
    return () => {
      stopGlide();
      contentWatcher.disconnect();
      boxWatcher.disconnect();
      box.removeEventListener('scroll', measure);
      for (const type of userScrolls) box.removeEventListener(type, release);
    };
  }, []);

  return (
    <div className={cn('relative flex flex-col', className)}>
      <div className="chat-scroll relative min-h-0 flex-1 overflow-y-auto" ref={scroller} role="log">
        <div className={cn('flex flex-col gap-6', contentClassName)} ref={content}>
          {turns.map((turn, position) => {
            const last = position === turns.length - 1;
            return (
              <div
                className={cn('flex flex-col gap-6', last && 'chat-turn-last')}
                key={`${chat.generation}:${turn.index}`}
                ref={last ? lastTurn : undefined}
              >
                {turn.messages.map(({ message, index }) =>
                  message.role === 'user' ? (
                    <Message
                      className="fade-in-0 slide-in-from-bottom-1 animate-in duration-300"
                      from="user"
                      key={index}
                    >
                      {message.status === 'removed' ? (
                        <p className="flex items-center gap-2 rounded-2xl border border-border border-dashed px-3.5 py-2 text-muted-foreground text-sm">
                          <Icon name="hidden" size={14} />
                          Message removed
                        </p>
                      ) : (
                        <MessageContent className="whitespace-pre-wrap break-words">
                          {message.text}
                        </MessageContent>
                      )}
                    </Message>
                  ) : (
                    <AssistantMessage
                      isLast={index === chat.messages.length - 1}
                      key={index}
                      message={message}
                      onRetry={chat.retry}
                    />
                  ),
                )}
              </div>
            );
          })}
        </div>
      </div>

      {moreBelow && (
        <Button
          aria-label="Scroll to the end"
          className="fade-in-0 -translate-x-1/2 absolute bottom-3 left-1/2 size-8 animate-in rounded-full shadow-sm"
          onClick={() => {
            hold.current = 'end';
            settle(true);
          }}
          size="icon"
          type="button"
          variant="outline"
        >
          <Icon name="arrowDown" size={14} />
        </Button>
      )}
    </div>
  );
}
