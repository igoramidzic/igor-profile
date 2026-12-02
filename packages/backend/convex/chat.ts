import { APPLICATION_PAGE_SLUGS } from '@igor/profile';
import { ConvexError, v } from 'convex/values';
import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { mutation, type MutationCtx, query, type QueryCtx } from './_generated/server';
import {
  MAX_MESSAGE_CHARS,
  MAX_USER_MESSAGES,
  rateLimiter,
  TURN_TIMEOUT_MS,
} from './lib/limits';
import { cleanAnalyticsId } from './lib/analytics';
import { messageStatusValidator, partValidator } from './schema';

// The public API of the chat. Visitors are anonymous: the browser makes up a
// random session id, keeps it in localStorage, and sends it with every call.
// Knowing the id is what gives access to a conversation, so it has to be long
// and is never listed or logged anywhere.

const SESSION_ID = /^[A-Za-z0-9_-]{32,64}$/;

function requireSession(sessionId: string): void {
  if (!SESSION_ID.test(sessionId)) {
    throw new ConvexError({ code: 'bad_session' as const });
  }
}

/**
 * The page a conversation is on, as the browser reports it: one of the site's
 * application pages, or absent for the home page. It is the one piece of
 * visitor-supplied context that reaches the agent, so only a known slug is
 * ever stored or used.
 *
 * An unknown slug is treated as the home page rather than rejected. That is
 * what a brand-new company page sends until the backend has been deployed with
 * the updated page list: its chat then works with the general context instead
 * of failing.
 */
const pageArg = v.optional(v.string());

function requirePage(page: string | undefined): string | undefined {
  return page !== undefined && APPLICATION_PAGE_SLUGS.includes(page) ? page : undefined;
}

async function activeThread(
  ctx: QueryCtx | MutationCtx,
  sessionId: string,
  page: string | undefined,
): Promise<Doc<'threads'> | null> {
  return await ctx.db
    .query('threads')
    .withIndex('by_session_page_active', (q) =>
      q.eq('sessionId', sessionId).eq('page', page).eq('active', true),
    )
    .unique();
}

/** The visitor's current conversation. Reactive, so it streams as the agent writes. */
export const thread = query({
  args: { sessionId: v.string(), page: pageArg },
  returns: v.object({
    status: v.union(v.literal('idle'), v.literal('generating')),
    /** True once the conversation has hit its length limit. */
    full: v.boolean(),
    messages: v.array(
      v.object({
        id: v.id('messages'),
        role: v.union(v.literal('user'), v.literal('assistant')),
        status: messageStatusValidator,
        text: v.string(),
        parts: v.array(partValidator),
        error: v.optional(v.string()),
        notice: v.optional(v.literal('moderation')),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    const { sessionId } = args;
    requireSession(sessionId);
    const current = await activeThread(ctx, sessionId, requirePage(args.page));
    if (!current) return { status: 'idle' as const, full: false, messages: [] };

    // Bounded by MAX_USER_MESSAGES: at most two messages per visitor turn.
    const messages = await ctx.db
      .query('messages')
      .withIndex('by_thread', (q) => q.eq('threadId', current._id))
      .take(MAX_USER_MESSAGES * 2 + 2);

    return {
      status: current.status,
      full: current.userMessageCount >= MAX_USER_MESSAGES,
      messages: messages.map((message) => ({
        id: message._id,
        role: message.role,
        status: message.status,
        text: message.text,
        parts: message.parts,
        error: message.error,
        notice: message.notice,
      })),
    };
  },
});

/** Send a message. The agent's reply is generated in the background. */
export const send = mutation({
  args: { sessionId: v.string(), text: v.string(), page: pageArg, analyticsId: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    requireSession(args.sessionId);
    const text = args.text.trim();
    if (!text) throw new ConvexError({ code: 'empty' as const });
    if (text.length > MAX_MESSAGE_CHARS) throw new ConvexError({ code: 'too_long' as const });

    const page = requirePage(args.page);
    const analyticsId = cleanAnalyticsId(args.analyticsId);
    let current = await activeThread(ctx, args.sessionId, page);
    if (current?.status === 'generating') throw new ConvexError({ code: 'busy' as const });
    if (current && current.userMessageCount >= MAX_USER_MESSAGES) {
      throw new ConvexError({ code: 'thread_full' as const });
    }

    // Each of these throws a ConvexError ({ kind: 'RateLimited', name, retryAfter })
    // when its limit is spent, which rolls the others back.
    await rateLimiter.limit(ctx, 'sendMessage', { key: args.sessionId, throws: true });
    await rateLimiter.limit(ctx, 'sendMessageDaily', { key: args.sessionId, throws: true });
    await rateLimiter.limit(ctx, 'sendMessageGlobal', { throws: true });
    await rateLimiter.limit(ctx, 'sendMessageGlobalDaily', { throws: true });

    if (!current) {
      const threadId = await ctx.db.insert('threads', {
        sessionId: args.sessionId,
        page,
        active: true,
        status: 'idle',
        stopRequested: false,
        userMessageCount: 0,
        analyticsId,
      });
      current = (await ctx.db.get(threadId))!;
    }

    const userMessageId = await ctx.db.insert('messages', {
      threadId: current._id,
      role: 'user',
      status: 'complete',
      text,
      parts: [],
    });
    const assistantMessageId = await ctx.db.insert('messages', {
      threadId: current._id,
      role: 'assistant',
      status: 'pending',
      text: '',
      parts: [],
    });
    await ctx.db.patch(current._id, {
      status: 'generating',
      stopRequested: false,
      userMessageCount: current.userMessageCount + 1,
      ...(analyticsId ? { analyticsId } : {}),
    });

    await ctx.scheduler.runAfter(0, internal.agent.respond, {
      threadId: current._id,
      userMessageId,
      assistantMessageId,
    });
    // If the action dies without reporting back, this unsticks the conversation.
    await ctx.scheduler.runAfter(TURN_TIMEOUT_MS, internal.turns.expire, { assistantMessageId });
    return null;
  },
});

/** Try again after a reply failed. Reuses the visitor's message instead of sending it twice. */
export const retry = mutation({
  args: { sessionId: v.string(), page: pageArg, analyticsId: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { sessionId } = args;
    requireSession(sessionId);
    const current = await activeThread(ctx, sessionId, requirePage(args.page));
    if (!current || current.status === 'generating') return null;

    const [last, previous] = await ctx.db
      .query('messages')
      .withIndex('by_thread', (q) => q.eq('threadId', current._id))
      .order('desc')
      .take(2);
    if (last?.role !== 'assistant' || last.status !== 'failed' || previous?.role !== 'user') {
      return null;
    }

    await rateLimiter.limit(ctx, 'sendMessage', { key: sessionId, throws: true });
    await rateLimiter.limit(ctx, 'sendMessageDaily', { key: sessionId, throws: true });
    await rateLimiter.limit(ctx, 'sendMessageGlobal', { throws: true });
    await rateLimiter.limit(ctx, 'sendMessageGlobalDaily', { throws: true });

    await ctx.db.patch(last._id, { status: 'pending', parts: [], error: undefined });
    const analyticsId = cleanAnalyticsId(args.analyticsId);
    await ctx.db.patch(current._id, {
      status: 'generating',
      stopRequested: false,
      ...(analyticsId ? { analyticsId } : {}),
    });
    await ctx.scheduler.runAfter(0, internal.agent.respond, {
      threadId: current._id,
      userMessageId: previous._id,
      assistantMessageId: last._id,
    });
    await ctx.scheduler.runAfter(TURN_TIMEOUT_MS, internal.turns.expire, {
      assistantMessageId: last._id,
    });
    return null;
  },
});

/** Ask the agent to stop writing. It notices within a moment and keeps what it has. */
export const stop = mutation({
  args: { sessionId: v.string(), page: pageArg },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { sessionId } = args;
    requireSession(sessionId);
    const current = await activeThread(ctx, sessionId, requirePage(args.page));
    if (current?.status === 'generating') {
      await ctx.db.patch(current._id, { stopRequested: true });
    }
    return null;
  },
});

/** Start over. The old conversation is kept in the database but no longer shown. */
export const reset = mutation({
  args: { sessionId: v.string(), page: pageArg },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { sessionId } = args;
    requireSession(sessionId);
    const current = await activeThread(ctx, sessionId, requirePage(args.page));
    if (current) {
      // A reply still being written sees stopRequested and winds down on its own.
      await ctx.db.patch(current._id, { active: false, stopRequested: true });
    }
    return null;
  },
});
