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
// For a message to reach the top, there has to be something below it to scroll
// past, so the last turn is always at least as tall as the box (see
// `.chat-turn-last` in chat.css). A short answer just leaves the rest of the
// box empty, as it would anyway.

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
  // True while the latest question is where we put it. It turns false the
  // moment the visitor scrolls by any means, and then nothing here moves them.
  const pinned = useRef(true);
  // True while the smooth scroll after sending is still on its way.
  const gliding = useRef(false);

  // Bring the latest question to the top: at once when the conversation is
  // first shown, smoothly when the visitor has just sent it.
  const shownBefore = useRef(false);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const smooth = shownBefore.current && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: anchorTop(), behavior: smooth ? 'smooth' : 'instant' });
    pinned.current = true;
    shownBefore.current = true;
    if (!smooth) return;
    gliding.current = true;
    const timer = setTimeout(() => (gliding.current = false), 700);
    return () => clearTimeout(timer);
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
      if (event.type !== 'mousedown' || event.target === box) pinned.current = false;
    };
    const userScrolls = ['wheel', 'touchmove', 'keydown', 'mousedown'] as const;
    // Earlier messages can change height after the fact (the chat being
    // expanded or shrunk rewraps them; Markdown rendering arrives late), which
    // moves the latest question. While it is still where we put it, put it back.
    const onResize = () => {
      if (pinned.current && !gliding.current) box.scrollTo({ top: anchorTop(), behavior: 'instant' });
      measure();
    };

    const contentWatcher = new ResizeObserver(onResize);
    const boxWatcher = new ResizeObserver(onResize);
    contentWatcher.observe(inner);
    boxWatcher.observe(box);
    box.addEventListener('scroll', measure, { passive: true });
    for (const type of userScrolls) box.addEventListener(type, release, { passive: true });
    return () => {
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
            const box = scroller.current;
            pinned.current = false;
            box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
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
