import { DAY, HOUR, MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { components } from '../_generated/api';

// The chat is public and every message spends API credit, so it is limited
// three ways: per visitor in bursts, per visitor per day, and across everyone.
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  /** A visitor can send a few quickly, then about one every 10 seconds. */
  sendMessage: { kind: 'token bucket', rate: 6, period: MINUTE, capacity: 4 },
  /** One visitor's daily allowance. */
  sendMessageDaily: { kind: 'fixed window', rate: 60, period: DAY },
  /** Everyone combined. Caps what a script cycling session ids can spend. */
  sendMessageGlobal: { kind: 'fixed window', rate: 150, period: HOUR },
  sendMessageGlobalDaily: { kind: 'fixed window', rate: 800, period: DAY },
});

/** Longest message a visitor can send, in characters. Room for a pasted job description. */
export const MAX_MESSAGE_CHARS = 6000;

/** A conversation ends after this many visitor messages; "New chat" starts another. */
export const MAX_USER_MESSAGES = 30;

/** If the agent has not finished by then, the message is marked failed. */
export const TURN_TIMEOUT_MS = 3 * MINUTE;
