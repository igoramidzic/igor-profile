// Model settings for the agent, in one place.

/** Answers visitors. Override with `npx convex env set ANTHROPIC_MODEL <id>`. */
export const AGENT_MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-opus-5-5';

/** How hard the agent thinks before answering: low, medium, high, xhigh, or max. */
export const AGENT_EFFORT = 'medium' as const;

/**
 * Upper bound on one reply, thinking included. Replies are a few paragraphs;
 * this is a spending limit for a public endpoint, not a target.
 */
export const AGENT_MAX_TOKENS = 8000;

/** Most tool-reading rounds in one reply. */
export const AGENT_MAX_ITERATIONS = 6;

/** Screens each visitor message before the agent sees it. */
export const SCREEN_MODEL = 'claude-haiku-5-5';
