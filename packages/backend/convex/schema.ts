import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/**
 * One piece of an assistant message, in the order the model produced it.
 * The chat UI renders these directly, so a page reload mid-answer picks up
 * exactly where the stream is.
 */
export const partValidator = v.union(
  v.object({
    type: v.literal('reasoning'),
    text: v.string(),
    done: v.boolean(),
    /** How long the model thought, once it has finished. */
    durationMs: v.optional(v.number()),
  }),
  v.object({
    type: v.literal('tool'),
    id: v.string(),
    name: v.string(),
    /** The tool's arguments as JSON, once the model has finished writing them. */
    input: v.string(),
    state: v.union(v.literal('running'), v.literal('done'), v.literal('error')),
  }),
  v.object({ type: v.literal('text'), text: v.string() }),
);

export const messageStatusValidator = v.union(
  /** Sent, the agent has not produced anything yet. */
  v.literal('pending'),
  v.literal('streaming'),
  v.literal('complete'),
  /** The visitor pressed stop. */
  v.literal('stopped'),
  v.literal('failed'),
  /** A visitor message taken down by the content check. Its text is erased. */
  v.literal('removed'),
);

export default defineSchema({
  threads: defineTable({
    /** Random id the visitor's browser keeps in localStorage. There is no login. */
    sessionId: v.string(),
    /** The session's current conversation. "New chat" retires it. */
    active: v.boolean(),
    status: v.union(v.literal('idle'), v.literal('generating')),
    stopRequested: v.boolean(),
    userMessageCount: v.number(),
  }).index('by_session_and_active', ['sessionId', 'active']),

  messages: defineTable({
    threadId: v.id('threads'),
    role: v.union(v.literal('user'), v.literal('assistant')),
    status: messageStatusValidator,
    /** A visitor's message. Empty on assistant messages. */
    text: v.string(),
    /** An assistant message's content. Empty on visitor messages. */
    parts: v.array(partValidator),
    /** Why an assistant message failed, as a code the UI turns into a sentence. */
    error: v.optional(
      v.union(
        v.literal('not_configured'),
        v.literal('busy'),
        v.literal('timeout'),
        v.literal('unknown'),
      ),
    ),
    /** Set on the short assistant note that replaces a removed message. */
    notice: v.optional(v.literal('moderation')),
  }).index('by_thread', ['threadId']),

  /**
   * The conversation as the model sees it (Anthropic message params, JSON).
   * Kept apart from `messages` so no public query can return it, and only
   * ever appended to. See lib/transcript.ts.
   */
  transcripts: defineTable({
    threadId: v.id('threads'),
    messages: v.string(),
  }).index('by_thread', ['threadId']),
});
