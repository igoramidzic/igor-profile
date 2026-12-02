import { preloadMessageResponse } from '@/components/ai-elements/message';
import { api } from '@igor/backend/api';
import type { Id } from '@igor/backend/dataModel';
import { useMutation, useQuery } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useMemo, useRef, useState } from 'react';
import { analyticsId, markChatter, track } from './analytics';
import { loadSession } from './session';

/** Keep in step with MAX_MESSAGE_CHARS in packages/backend/convex/lib/limits.ts. */
export const MAX_MESSAGE_CHARS = 6000;

/**
 * The visitor's PostHog id for the backend, or nothing. Off until the live
 * backend accepts `analyticsId`: the backend rejects calls with fields it does
 * not know, so sending it early breaks the chat. Turn on after
 * `pnpm deploy:backend` has shipped packages/backend/convex/chat.ts.
 */
const SEND_ANALYTICS_ID = false;
function withAnalyticsId(): { analyticsId?: string } {
  const id = SEND_ANALYTICS_ID ? analyticsId() : undefined;
  return id ? { analyticsId: id } : {};
}

/** A short name for why a message could not be sent, for analytics. */
function failureReason(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as { code?: string; kind?: string; name?: string };
    if (data.kind === 'RateLimited') return `rate_limited:${data.name ?? 'unknown'}`;
    if (data.code) return data.code;
  }
  return 'network';
}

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

/**
 * Everything a chat UI needs: the live conversation, the text being typed, and
 * the actions. Used by the card on the home page and the popup on application
 * pages, which only differ in layout.
 *
 * `page` is the application page the chat is on (its slug), or undefined on
 * the home page. Each page has its own conversation for the same visitor.
 * `company` is that page's company, for analytics.
 */
export function useChat(page?: string, company?: string) {
  const [session] = useState(loadSession);
  const args = useMemo(
    () => (page ? { sessionId: session.id, page } : { sessionId: session.id }),
    [session.id, page],
  );
  const thread = useQuery(api.chat.thread, args);

  const [input, setInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped by "New chat" so message rows from the old conversation are not reused.
  const [generation, setGeneration] = useState(0);
  const textarea = useRef<HTMLTextAreaElement>(null);

  // The visitor's message and the agent's placeholder show at once, before the server confirms.
  const send = useMutation(api.chat.send).withOptimisticUpdate((store, { text }) => {
    const current = store.getQuery(api.chat.thread, args);
    if (!current) return;
    store.setQuery(api.chat.thread, args, {
      ...current,
      status: 'generating',
      messages: [
        ...current.messages,
        { id: 'pending-user' as Id<'messages'>, role: 'user', status: 'complete', text: text.trim(), parts: [], error: undefined, notice: undefined },
        { id: 'pending-assistant' as Id<'messages'>, role: 'assistant', status: 'pending', text: '', parts: [], error: undefined, notice: undefined },
      ],
    });
  });
  const stopMutation = useMutation(api.chat.stop);
  const retryMutation = useMutation(api.chat.retry);
  const reset = useMutation(api.chat.reset).withOptimisticUpdate((store) => {
    store.setQuery(api.chat.thread, args, { status: 'idle', full: false, messages: [] });
  });

  const messages = thread?.messages ?? [];
  const generating = thread?.status === 'generating';
  const text = input.trim();
  const tooLong = text.length > MAX_MESSAGE_CHARS;

  /** `suggestion` is the label of the suggestion chip that sent it, if one did. */
  const submit = (value: string, suggestion?: string) => {
    const message = value.trim();
    if (!message || generating || thread === undefined) return;
    setNotice(null);
    setInput('');
    preloadMessageResponse();
    const number = messages.filter((entry) => entry.role === 'user').length + 1;
    track('chat message sent', {
      chat_message_number: number,
      chat_message_length: message.length,
      chat_source: suggestion ? 'suggestion' : 'typed',
      chat_suggestion: suggestion,
    });
    if (number === 1) track('chat conversation started', { chat_source: suggestion ? 'suggestion' : 'typed' });
    markChatter({ slug: page, company });
    send({ ...args, text: message, ...withAnalyticsId() }).catch((error: unknown) => {
      track('chat message failed', { chat_failure: failureReason(error) });
      setNotice(explain(error));
      // Give the text back so nothing typed is lost.
      setInput((current) => current || message);
    });
  };

  return {
    /** Undefined until the conversation has loaded. */
    thread,
    messages,
    generating,
    /** A returning visitor may have a conversation; wait for it before showing the empty state. */
    loading: thread === undefined && session.returning,
    full: thread?.full ?? false,
    generation,
    input,
    setInput,
    text,
    tooLong,
    canSend: Boolean(text) && !tooLong && !generating && !thread?.full && thread !== undefined,
    notice,
    textarea,
    submit,
    stop: () => {
      track('chat reply stopped');
      void stopMutation(args);
    },
    retry: () => {
      setNotice(null);
      track('chat reply retried');
      retryMutation({ ...args, ...withAnalyticsId() }).catch((error: unknown) => {
        track('chat message failed', { chat_failure: failureReason(error), chat_retry: true });
        setNotice(explain(error));
      });
    },
    startOver: () => {
      setNotice(null);
      track('chat new conversation', {
        chat_previous_messages: messages.filter((entry) => entry.role === 'user').length,
      });
      setGeneration((value) => value + 1);
      void reset(args);
      textarea.current?.focus();
    },
  };
}

export type Chat = ReturnType<typeof useChat>;
