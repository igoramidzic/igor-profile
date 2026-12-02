// The chat's events in PostHog. The snippet itself (integrations/posthog.mjs)
// only loads on amidzic.me, so in dev and previews `window.posthog` is missing
// and every call here does nothing.
//
// Each event already carries `site_page`, `company` and `application_page`,
// registered by the snippet. The agent's side of a conversation (model, tokens,
// cost, latency, tool calls) is sent by the backend as PostHog LLM analytics
// events under the same visitor; see packages/backend/convex/lib/analytics.ts.
//
// The chat's session id is never sent: knowing it gives access to the
// conversation.

interface PostHog {
  __loaded?: boolean;
  capture: (event: string, properties?: Record<string, unknown>) => void;
  setPersonProperties: (set?: Record<string, unknown>, setOnce?: Record<string, unknown>) => void;
  get_distinct_id: () => string;
}

function posthog(): PostHog | undefined {
  return (window as unknown as { posthog?: PostHog }).posthog;
}

export function track(event: string, properties?: Record<string, unknown>): void {
  try {
    posthog()?.capture(event, properties);
  } catch {
    // Analytics never gets in the chat's way.
  }
}

/**
 * The visitor's PostHog id, sent with each message so the backend's LLM events
 * land on the same person. Undefined when PostHog isn't running (dev, ad
 * blockers that still got through), and the backend then sends nothing.
 */
export function analyticsId(): string | undefined {
  try {
    const ph = posthog();
    return ph?.__loaded ? ph.get_distinct_id() || undefined : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Marks the visitor as someone who chatted. The site only keeps person profiles
 * for identified visitors (`person_profiles: 'identified_only'`); setting
 * properties creates one, so chatters show up under Persons and pageview-only
 * visitors stay anonymous.
 */
export function markChatter(page: { slug?: string; company?: string }): void {
  try {
    const where = page.slug ?? 'home';
    posthog()?.setPersonProperties(
      { last_chat_page: where, last_chat_company: page.company ?? null, last_chat_at: new Date().toISOString() },
      { first_chat_page: where, first_chat_company: page.company ?? null, first_chat_at: new Date().toISOString() },
    );
  } catch {
    // As above.
  }
}
