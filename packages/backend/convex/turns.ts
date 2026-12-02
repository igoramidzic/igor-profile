import { v } from 'convex/values';
import { internalMutation, internalQuery } from './_generated/server';
import { partValidator } from './schema';

// What the agent action (agent.ts) reads and writes while it answers one
// message. Actions cannot touch the database directly, so each step is a small
// internal function here.

/** The model's notice to the visitor when their message is taken down. */
const REMOVED_NOTICE =
  "I can't respond to that message, so I've removed it. I'm glad to answer questions about Igor's work and experience.";

/** Everything the action needs to start answering. */
export const begin = internalQuery({
  args: { threadId: v.id('threads'), userMessageId: v.id('messages') },
  returns: v.union(
    v.null(),
    v.object({
      userText: v.string(),
      transcript: v.string(),
      page: v.optional(v.string()),
      analyticsId: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const userMessage = await ctx.db.get(args.userMessageId);
    if (!userMessage) return null;
    const transcript = await ctx.db
      .query('transcripts')
      .withIndex('by_thread', (q) => q.eq('threadId', args.threadId))
      .unique();
    const thread = await ctx.db.get(args.threadId);
    return {
      userText: userMessage.text,
      transcript: transcript?.messages ?? '[]',
      page: thread?.page,
      analyticsId: thread?.analyticsId,
    };
  },
});

/** Whether the visitor has asked for this reply to stop (or it has already ended some other way). */
export const shouldStop = internalQuery({
  args: { assistantMessageId: v.id('messages') },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.assistantMessageId);
    if (!message || (message.status !== 'pending' && message.status !== 'streaming')) return true;
    const thread = await ctx.db.get(message.threadId);
    return thread?.stopRequested ?? true;
  },
});

/**
 * Save the reply so far. Called a few times a second while the model streams,
 * which is what the visitor's browser is subscribed to. Returns whether the
 * visitor has asked the agent to stop.
 */
export const progress = internalMutation({
  args: { assistantMessageId: v.id('messages'), parts: v.array(partValidator) },
  returns: v.object({ stop: v.boolean() }),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.assistantMessageId);
    // Already finished some other way (timed out, or the visitor started over).
    if (!message || (message.status !== 'pending' && message.status !== 'streaming')) {
      return { stop: true };
    }
    await ctx.db.patch(message._id, { status: 'streaming', parts: args.parts });
    const thread = await ctx.db.get(message.threadId);
    return { stop: thread?.stopRequested ?? true };
  },
});

/** The reply is done (or was stopped): save it and add the turn to the model's history. */
export const finish = internalMutation({
  args: {
    threadId: v.id('threads'),
    assistantMessageId: v.id('messages'),
    parts: v.array(partValidator),
    status: v.union(v.literal('complete'), v.literal('stopped')),
    /** This turn's Anthropic message params as a JSON array, appended to the transcript. */
    turn: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.assistantMessageId);
    if (!message || (message.status !== 'pending' && message.status !== 'streaming')) return null;
    await ctx.db.patch(message._id, { status: args.status, parts: args.parts });
    await ctx.db.patch(args.threadId, { status: 'idle', stopRequested: false });

    const transcript = await ctx.db
      .query('transcripts')
      .withIndex('by_thread', (q) => q.eq('threadId', args.threadId))
      .unique();
    const turn = JSON.parse(args.turn) as unknown[];
    if (transcript) {
      const messages = JSON.parse(transcript.messages) as unknown[];
      await ctx.db.patch(transcript._id, { messages: JSON.stringify([...messages, ...turn]) });
    } else {
      await ctx.db.insert('transcripts', { threadId: args.threadId, messages: args.turn });
    }
    return null;
  },
});

/**
 * The content check rejected the visitor's message: erase its text, and answer
 * with a fixed note. Nothing is added to the model's history.
 */
export const remove = internalMutation({
  args: {
    threadId: v.id('threads'),
    userMessageId: v.id('messages'),
    assistantMessageId: v.id('messages'),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userMessageId, { status: 'removed', text: '' });
    await ctx.db.patch(args.assistantMessageId, {
      status: 'complete',
      notice: 'moderation',
      parts: [{ type: 'text', text: REMOVED_NOTICE }],
    });
    await ctx.db.patch(args.threadId, { status: 'idle', stopRequested: false });
    return null;
  },
});

/** The reply could not be produced. The UI shows why and offers to try again. */
export const fail = internalMutation({
  args: {
    assistantMessageId: v.id('messages'),
    error: v.union(
      v.literal('not_configured'),
      v.literal('busy'),
      v.literal('budget'),
      v.literal('unknown'),
    ),
    parts: v.array(partValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.assistantMessageId);
    if (!message || (message.status !== 'pending' && message.status !== 'streaming')) return null;
    await ctx.db.patch(message._id, { status: 'failed', error: args.error, parts: args.parts });
    await ctx.db.patch(message.threadId, { status: 'idle', stopRequested: false });
    return null;
  },
});

/** Scheduled alongside every reply: fails it if it is somehow still running. */
export const expire = internalMutation({
  args: { assistantMessageId: v.id('messages') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.assistantMessageId);
    if (!message || (message.status !== 'pending' && message.status !== 'streaming')) return null;
    await ctx.db.patch(message._id, { status: 'failed', error: 'timeout' });
    await ctx.db.patch(message.threadId, { status: 'idle', stopRequested: false });
    return null;
  },
});
