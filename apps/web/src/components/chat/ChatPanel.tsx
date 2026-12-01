import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from '@/components/ai-elements/conversation';
import { Message, MessageContent, preloadMessageResponse } from '@/components/ai-elements/message';
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from '@/components/ai-elements/prompt-input';
import { Shimmer } from '@/components/ai-elements/shimmer';
import { Suggestion, Suggestions } from '@/components/ai-elements/suggestion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { api } from '@igor/backend/api';
import type { Id } from '@igor/backend/dataModel';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useRef, useState } from 'react';
import { AssistantMessage } from './AssistantMessage';
import { Icon } from './Icon';
import { loadSession } from './session';

/** Keep in step with MAX_MESSAGE_CHARS in packages/backend/convex/lib/limits.ts. */
const MAX_MESSAGE_CHARS = 6000;

const SUGGESTIONS = [
  'What is Igor strongest at?',
  'Where is his experience thin?',
  'How does he work with AI agents?',
  'What did he build at KeyBank?',
];
const FIT_PROMPT = "Here's a job description. Is Igor a fit for it?\n\n";

/** Why a message could not be sent, as a sentence for the visitor. */
function explain(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as { code?: string; kind?: string; name?: string; retryAfter?: number };
    if (data.kind === 'RateLimited') {
      if (data.name === 'sendMessage') {
        const seconds = Math.max(1, Math.ceil((data.retryAfter ?? 0) / 1000));
        return `You're sending messages quickly. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`;
      }
      if (data.name === 'sendMessageDaily') return "You've reached today's limit for this chat.";
      return 'The chat is getting a lot of traffic right now. Try again in a little while.';
    }
    if (data.code === 'too_long') return 'That message is too long. Please shorten it.';
    if (data.code === 'thread_full') {
      return 'This conversation has reached its limit. Start a new chat to keep going.';
    }
    if (data.code === 'busy') return 'Wait for the current answer to finish first.';
  }
  return "That didn't send. Check your connection and try again.";
}

export function ChatPanel() {
  const [session] = useState(loadSession);
  const args = { sessionId: session.id };
  const thread = useQuery(api.chat.thread, args);

  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped by "New chat" so message rows from the old conversation are not reused.
  const [generation, setGeneration] = useState(0);
  const textarea = useRef<HTMLTextAreaElement>(null);

  // The visitor's message and the agent's placeholder show at once, before the server confirms.
  const send = useMutation(api.chat.send).withOptimisticUpdate((store, { sessionId, text }) => {
    const current = store.getQuery(api.chat.thread, { sessionId });
    if (!current) return;
    store.setQuery(api.chat.thread, { sessionId }, {
      ...current,
      status: 'generating',
      messages: [
        ...current.messages,
        { id: 'pending-user' as Id<'messages'>, role: 'user', status: 'complete', text: text.trim(), parts: [], error: undefined, notice: undefined },
        { id: 'pending-assistant' as Id<'messages'>, role: 'assistant', status: 'pending', text: '', parts: [], error: undefined, notice: undefined },
      ],
    });
  });
  const stop = useMutation(api.chat.stop);
  const retry = useMutation(api.chat.retry);
  const reset = useMutation(api.chat.reset).withOptimisticUpdate((store, { sessionId }) => {
    store.setQuery(api.chat.thread, { sessionId }, { status: 'idle', full: false, messages: [] });
  });

  const messages = thread?.messages ?? [];
  const generating = thread?.status === 'generating';
  // A returning visitor may have a conversation; wait for it before showing the empty state.
  const loading = thread === undefined && session.returning;
  const text = input.trim();
  const tooLong = text.length > MAX_MESSAGE_CHARS;
  const canSend = Boolean(text) && !tooLong && !generating && !thread?.full && thread !== undefined;

  const submit = (value: string) => {
    const message = value.trim();
    if (!message || generating || thread === undefined) return;
    setNotice(null);
    setInput('');
    preloadMessageResponse();
    send({ ...args, text: message }).catch((error: unknown) => {
      setNotice(explain(error));
      // Give the text back so nothing typed is lost.
      setInput((current) => current || message);
    });
  };

  const startOver = () => {
    setNotice(null);
    setGeneration((value) => value + 1);
    void reset(args);
    textarea.current?.focus();
  };

  return (
    <section
      aria-label="Chat with Igor's agent"
      className="overflow-hidden rounded-[1.25rem] border border-input bg-card shadow-[var(--shadow)]"
    >
      <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 font-semibold text-[1.0625rem] tracking-tight">
            <span className="chat-live-dot" />
            Ask my agent
          </h2>
          <p className="mt-1 max-w-[34rem] text-muted-foreground text-sm leading-relaxed">
            It has read my résumé and project notes, and I've told it to be honest with you, gaps
            included.
          </p>
        </div>
        {messages.length > 0 && (
          <Button className="-mr-2 shrink-0" onClick={startOver} size="sm" variant="ghost">
            <Icon name="plus" size={14} />
            New chat
          </Button>
        )}
      </header>

      {loading ? (
        <div className="px-5 pb-5 text-sm sm:px-6">
          <Shimmer as="span" duration={1.4}>
            Loading your conversation
          </Shimmer>
        </div>
      ) : messages.length === 0 ? (
        <div className="px-5 pb-4 sm:px-6">
          <Suggestions>
            {SUGGESTIONS.map((suggestion) => (
              <Suggestion
                disabled={thread === undefined}
                key={suggestion}
                onClick={submit}
                suggestion={suggestion}
              />
            ))}
            <Suggestion
              onClick={() => {
                setInput(FIT_PROMPT);
                textarea.current?.focus();
              }}
              suggestion="Paste a job description"
            >
              <Icon name="document" size={14} />
              Paste a job description
            </Suggestion>
          </Suggestions>
        </div>
      ) : (
        <Conversation
          className="flex max-h-[min(34rem,62vh)] flex-col border-border border-t"
          initial="instant"
        >
          <ConversationContent className="gap-6 px-5 py-5 sm:px-6" scrollClassName="chat-scroll min-h-0">
            {messages.map((message, index) =>
              message.role === 'user' ? (
                <Message
                  className="fade-in-0 slide-in-from-bottom-1 animate-in duration-300"
                  from="user"
                  key={`${generation}:${index}`}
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
                  isLast={index === messages.length - 1}
                  key={`${generation}:${index}`}
                  message={message}
                  onRetry={() => {
                    setNotice(null);
                    retry(args).catch((error: unknown) => setNotice(explain(error)));
                  }}
                />
              ),
            )}
          </ConversationContent>
          <ConversationScrollButton className="bottom-3 size-8 shadow-sm" />
        </Conversation>
      )}

      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        {(notice || thread?.full) && (
          <p
            className="mb-2 flex items-start gap-2 rounded-xl bg-secondary px-3.5 py-2.5 text-ink-dim text-sm"
            role="status"
          >
            <Icon className="mt-0.5 shrink-0 text-muted-foreground" name="warning" size={15} />
            {notice ?? 'This conversation has reached its limit. Start a new chat to keep going.'}
          </p>
        )}

        <PromptInput onSubmit={() => submit(input)}>
          <PromptInputTextarea
            aria-label="Your question"
            disabled={thread?.full}
            onChange={(event) => setInput(event.target.value)}
            onFocus={preloadMessageResponse}
            placeholder="Ask about my experience, skills, or fit for a role"
            ref={textarea}
            value={input}
          />
          <PromptInputFooter>
            <p
              className={cn(
                'pl-1 font-mono text-[0.6875rem] text-muted-foreground',
                tooLong && 'text-destructive',
              )}
            >
              {text.length > MAX_MESSAGE_CHARS * 0.8 ? (
                `${text.length.toLocaleString()} / ${MAX_MESSAGE_CHARS.toLocaleString()}`
              ) : (
                <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
              )}
            </p>
            {generating ? (
              <Button
                aria-label="Stop the answer"
                className="rounded-full"
                onClick={() => void stop(args)}
                size="icon-sm"
                type="button"
              >
                <Icon name="stop" size={14} />
              </Button>
            ) : (
              <PromptInputSubmit aria-label="Send" disabled={!canSend}>
                <Icon name="arrowUp" size={15} />
              </PromptInputSubmit>
            )}
          </PromptInputFooter>
        </PromptInput>

        <p className="px-1 pt-2.5 text-center text-[0.75rem] text-muted-foreground leading-snug">
          Answers are AI-generated and can be wrong. Conversations are saved so you can pick up
          where you left off.
        </p>
      </div>
    </section>
  );
}
