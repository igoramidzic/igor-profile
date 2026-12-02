import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from '@/components/ai-elements/chain-of-thought';
import { Message, MessageContent, MessageResponse } from '@/components/ai-elements/message';
import { Shimmer } from '@/components/ai-elements/shimmer';
import { Button } from '@/components/ui/button';
import { RESUME_PATHS } from '@igor/profile';
import { cn } from '@/lib/utils';
import { type ComponentProps, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { describeTool, formatDuration } from './activity';
import { Icon } from './Icon';
import type { ChatMessage, ReasoningPart, ToolPart } from './types';
import { useSmoothText } from './use-smooth-text';

// One reply from the agent. Its parts arrive in the order the model produced
// them: thinking, tool calls, more thinking, then the answer. Runs of thinking
// and tool calls are shown together as one collapsible trail of steps; text is
// rendered as Markdown.

type Block =
  | { kind: 'activity'; steps: (ReasoningPart | ToolPart)[] }
  | { kind: 'text'; text: string };

function toBlocks(parts: ChatMessage['parts']): Block[] {
  const blocks: Block[] = [];
  for (const part of parts) {
    // The model often opens a thinking step that ends up with nothing to show.
    // Leaving those out keeps the trail from flickering in and out between steps.
    if (part.type === 'reasoning' && !part.text.trim()) continue;
    const last = blocks.at(-1);
    if (part.type === 'text') {
      blocks.push({ kind: 'text', text: part.text });
    } else if (last?.kind === 'activity') {
      last.steps.push(part);
    } else {
      blocks.push({ kind: 'activity', steps: [part] });
    }
  }
  return blocks;
}

const ERROR_TEXT: Record<string, string> = {
  not_configured: "The agent isn't set up yet: the server has no API key.",
  busy: 'The model is busy right now.',
  budget:
    'The agent has hit its monthly budget and is back next month. Everything it knows is on these pages.',
  timeout: 'That took too long and was cancelled.',
  unknown: 'Something went wrong while answering.',
};

export function AssistantMessage({
  message,
  isLast,
  onRetry,
}: {
  message: ChatMessage;
  isLast: boolean;
  onRetry: () => void;
}) {
  const live = message.status === 'pending' || message.status === 'streaming';
  const blocks = toBlocks(message.parts);

  if (message.notice === 'moderation') {
    return (
      <Message from="assistant">
        <div className="flex items-start gap-2.5 text-muted-foreground text-sm">
          <Icon className="mt-0.5 shrink-0" name="hidden" />
          <p>{message.parts.find((part) => part.type === 'text')?.text}</p>
        </div>
      </Message>
    );
  }

  return (
    <Message from="assistant">
      <MessageContent className="gap-3.5">
        {blocks.map((block, index) => {
          const trailing = index === blocks.length - 1;
          return block.kind === 'activity' ? (
            <Activity active={live && trailing} key={index} steps={block.steps} />
          ) : (
            <AnswerText
              afterTrail={blocks[index - 1]?.kind === 'activity'}
              key={index}
              streaming={live && trailing}
              text={block.text}
            />
          );
        })}

        {/* Sent, nothing back yet: the message is being screened and the model is starting. */}
        {live && blocks.length === 0 && (
          <div className="flex items-center gap-2 text-sm">
            <ThinkingMark />
            <Shimmer as="span" duration={1.4}>
              {message.status === 'pending' ? 'Reading your message' : 'Working on it'}
            </Shimmer>
          </div>
        )}
        {message.status === 'stopped' && (
          <p className="font-mono text-[0.6875rem] text-muted-foreground uppercase tracking-wider">
            Stopped
          </p>
        )}

        {message.status === 'failed' && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border bg-secondary/60 px-3.5 py-2.5 text-sm">
            <Icon className="shrink-0 text-destructive" name="warning" />
            <p className="min-w-0 flex-1 text-ink-dim">
              {ERROR_TEXT[message.error ?? 'unknown'] ?? ERROR_TEXT.unknown}
            </p>
            {/* Trying again cannot help once the month's budget is spent. */}
            {isLast && message.error !== 'budget' && (
              <Button onClick={onRetry} size="xs" variant="outline">
                <Icon name="retry" size={12} />
                Try again
              </Button>
            )}
          </div>
        )}
      </MessageContent>
    </Message>
  );
}

/**
 * Links in answers: pages on this site open here, anything else in a new tab.
 * A link to one of Igor's resumes becomes a button that opens it in a new tab.
 */
function AnswerLink({ href = '', children }: ComponentProps<'a'>) {
  if (RESUME_PATHS.has(href)) {
    return (
      <a className="chat-download" href={href} rel="noopener" target="_blank">
        <Icon name="download" size={15} />
        <span>{children}</span>
      </a>
    );
  }
  const internal = href.startsWith('/') && !href.startsWith('//');
  return (
    <a href={href} {...(internal ? {} : { rel: 'noopener noreferrer', target: '_blank' })}>
      {children}
    </a>
  );
}

const ANSWER_COMPONENTS = { a: AnswerLink };
// The agent only links to this site and to Igor's own profiles, so the
// "you are leaving this site" prompt Streamdown adds by default is noise.
const LINK_SAFETY = { enabled: false };

/** How long the trail above takes to fold away (the collapsible's animation, plus a breath). */
const TRAIL_COLLAPSE_MS = 240;

/**
 * A stretch of the answer. When it arrives live right after the agent's trail
 * of steps, it waits for the trail to fold away before it starts appearing, so
 * the two never move at once.
 */
function AnswerText({
  text,
  streaming,
  afterTrail,
}: {
  text: string;
  streaming: boolean;
  afterTrail: boolean;
}) {
  // Decided once, when the text first appears. Text that is already there when
  // the conversation loads (a finished reply, or a reload mid-answer) shows at once.
  const [held, setHeld] = useState(streaming && afterTrail);
  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => setHeld(false), TRAIL_COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [held]);
  const wasHeld = useRef(held).current;

  if (held) return null;
  return <AnswerBody fromStart={wasHeld} streaming={streaming} text={text} />;
}

function AnswerBody({
  text,
  streaming,
  fromStart,
}: {
  text: string;
  streaming: boolean;
  fromStart: boolean;
}) {
  const shown = useSmoothText(text, streaming, fromStart);
  return (
    <MessageResponse
      className="chat-answer"
      components={ANSWER_COMPONENTS}
      linkSafety={LINK_SAFETY}
    >
      {shown}
    </MessageResponse>
  );
}

/** What the header says once the steps are finished: "Thought for 6s · read 2 sections". */
function summarize(steps: (ReasoningPart | ToolPart)[]): string {
  const thoughtMs = steps.reduce(
    (total, step) => total + (step.type === 'reasoning' ? (step.durationMs ?? 0) : 0),
    0,
  );
  const count = (name: string) =>
    steps.filter((step) => step.type === 'tool' && step.name === name && step.state !== 'error')
      .length;
  const reads = count('read_profile');
  const pages = count('read_application_page');
  const checks = count('list_applications');

  const pieces: string[] = [];
  if (steps.some((step) => step.type === 'reasoning')) {
    pieces.push(thoughtMs ? `Thought for ${formatDuration(thoughtMs)}` : 'Thought it through');
  }
  if (reads) pieces.push(`read ${reads} ${reads === 1 ? 'section' : 'sections'}`);
  if (pages) pieces.push(pages === 1 ? 'read his page' : `read ${pages} pages`);
  if (checks) pieces.push('checked applications');
  const summary = pieces.join(' · ') || 'looked things up';
  return summary.charAt(0).toUpperCase() + summary.slice(1);
}

function Activity({ steps, active }: { steps: (ReasoningPart | ToolPart)[]; active: boolean }) {
  // Open while the agent is working, including when the page is reloaded
  // mid-answer. It folds away the moment the answer starts (the answer waits
  // for it, see AnswerText), unless the visitor has opened or closed it
  // themselves.
  const [open, setOpen] = useState(active);
  const touched = useRef(false);
  const wasActive = useRef(active);

  useLayoutEffect(() => {
    if (wasActive.current && !active && !touched.current) setOpen(false);
    wasActive.current = active;
  }, [active]);

  return (
    <ChainOfThought
      onOpenChange={(next) => {
        touched.current = true;
        setOpen(next);
      }}
      open={open}
    >
      <ChainOfThoughtHeader
        icon={active ? <ThinkingMark /> : <Icon className="shrink-0" name="sparkle" size={15} />}
      >
        {active ? (
          <Shimmer as="span" duration={1.4}>
            Working on it
          </Shimmer>
        ) : (
          summarize(steps)
        )}
      </ChainOfThoughtHeader>

      <ChainOfThoughtContent>
        <div className="pl-px">
          {steps.map((step, index) =>
            step.type === 'reasoning' ? (
              <ReasoningStep
                active={active && index === steps.length - 1}
                key={index}
                last={index === steps.length - 1}
                step={step}
              />
            ) : (
              <ToolStepRow key={step.id} last={index === steps.length - 1} step={step} />
            ),
          )}
        </div>
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}

function ReasoningStep({
  step,
  active,
  last,
}: {
  step: ReasoningPart;
  active: boolean;
  last: boolean;
}) {
  const thinking = active && !step.done;
  const text = useSmoothText(step.text, thinking);
  const scroller = useRef<HTMLDivElement>(null);

  // Keep the newest line of thinking in view while it streams.
  useEffect(() => {
    if (thinking && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [text, thinking]);

  return (
    <ChainOfThoughtStep
      icon={<Icon className={cn(thinking && 'chat-breathe text-signal')} name="thinking" size={15} />}
      label={
        thinking
          ? 'Thinking'
          : step.durationMs
            ? `Thought for ${formatDuration(step.durationMs)}`
            : 'Thought'
      }
      last={last}
      status={thinking ? 'active' : 'complete'}
    >
      {text && (
        <div
          className="chat-thinking max-h-44 overflow-y-auto whitespace-pre-wrap text-[0.8125rem] text-muted-foreground leading-relaxed"
          ref={scroller}
        >
          {text}
        </div>
      )}
    </ChainOfThoughtStep>
  );
}

function ToolStepRow({ step, last }: { step: ToolPart; last: boolean }) {
  const tool = describeTool(step.name, step.input);
  const running = step.state === 'running';

  return (
    <ChainOfThoughtStep
      icon={
        running ? (
          <span className="chat-spinner" />
        ) : (
          <Icon name={step.state === 'error' ? 'xmark' : tool.icon} size={15} />
        )
      }
      label={
        <span className="inline-flex items-center gap-1.5">
          {running ? tool.running : step.state === 'error' ? tool.failed : tool.done}
          {step.state === 'done' && (
            <Icon className="chat-pop text-signal" name="check" size={12} />
          )}
        </span>
      }
      last={last}
      status={running ? 'active' : 'complete'}
    />
  );
}

/**
 * The "agent is working" mark: a 3x3 grid of dots lit in a diagonal wave,
 * like a small dot-matrix display.
 */
export function ThinkingMark() {
  return (
    <span aria-hidden="true" className="chat-matrix">
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} style={{ animationDelay: `${((index % 3) + Math.floor(index / 3)) * 120}ms` }} />
      ))}
    </span>
  );
}
