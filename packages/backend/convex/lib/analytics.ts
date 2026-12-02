// The agent's side of each conversation in PostHog (project "amidzic.me"), as
// LLM analytics events: one `$ai_generation` per model request (model, tokens,
// latency, stop reason; PostHog works out the cost) and one `$ai_trace` per
// reply, grouped by the reply's id. They are filed under the visitor's own
// PostHog id, which the browser sends with each message, so they sit next to
// the visitor's pageviews and chat events. No id (dev, or PostHog blocked in
// the browser), no events.
//
// The visitor's question and the agent's answer are included, so conversations
// can be read in PostHog's LLM analytics. Set CAPTURE_CONTENT to false to send
// only the numbers.

import { findApplicationPage } from '@igor/profile';

/** The public project token, the same one the site's snippet uses (integrations/posthog.mjs). */
const TOKEN = 'phc_kWZSZ4una3XLZWVV2Kte9kJecP4PXAokKG3Q8JuXYta8';
const BATCH_URL = 'https://us.i.posthog.com/batch/';

export const CAPTURE_CONTENT = true;

/** A browser's PostHog distinct id. Anything else is dropped rather than stored. */
const ANALYTICS_ID = /^[A-Za-z0-9_.:@-]{1,200}$/;

export function cleanAnalyticsId(id: string | undefined): string | undefined {
  return id && ANALYTICS_ID.test(id) ? id : undefined;
}

export interface Generation {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  latencyMs: number;
  stopReason: string | null;
  tools: string[];
}

export interface Reply {
  distinctId: string;
  /** The assistant message's id: one trace per reply. */
  traceId: string;
  threadId: string;
  page: string | undefined;
  outcome: 'complete' | 'stopped' | 'refused' | 'empty' | 'removed' | 'failed';
  error?: string;
  question: string;
  answer: string;
  generations: Generation[];
  latencyMs: number;
}

/** Sends one reply's events. Never throws: analytics must not fail a reply. */
export async function captureReply(reply: Reply): Promise<void> {
  const company = findApplicationPage(reply.page)?.company;
  const common = {
    $ai_trace_id: reply.traceId,
    $ai_session_id: reply.threadId,
    site_page: reply.page ?? 'home',
    application_page: Boolean(company),
    ...(company ? { company } : {}),
  };
  const now = Date.now();
  const tools = reply.generations.flatMap((generation) => generation.tools);

  const events = [
    ...reply.generations.map((generation, index) => ({
      event: '$ai_generation',
      distinct_id: reply.distinctId,
      timestamp: new Date(now - (reply.generations.length - index)).toISOString(),
      properties: {
        ...common,
        $ai_span_id: `${reply.traceId}-${index}`,
        $ai_parent_id: reply.traceId,
        $ai_span_name: `round ${index + 1}`,
        $ai_provider: 'anthropic',
        $ai_model: generation.model,
        $ai_input_tokens: generation.inputTokens,
        $ai_output_tokens: generation.outputTokens,
        $ai_cache_read_input_tokens: generation.cacheReadTokens,
        $ai_cache_creation_input_tokens: generation.cacheWriteTokens,
        $ai_latency: generation.latencyMs / 1000,
        $ai_stop_reason: generation.stopReason,
        $ai_tools_called: generation.tools,
        ...(CAPTURE_CONTENT && index === 0
          ? { $ai_input: [{ role: 'user', content: reply.question }] }
          : {}),
        ...(CAPTURE_CONTENT && index === reply.generations.length - 1
          ? { $ai_output_choices: [{ role: 'assistant', content: reply.answer }] }
          : {}),
      },
    })),
    {
      event: '$ai_trace',
      distinct_id: reply.distinctId,
      timestamp: new Date(now).toISOString(),
      properties: {
        ...common,
        $ai_span_name: 'chat reply',
        $ai_latency: reply.latencyMs / 1000,
        $ai_is_error: reply.outcome === 'failed',
        ...(reply.error ? { $ai_error: reply.error } : {}),
        chat_outcome: reply.outcome,
        chat_rounds: reply.generations.length,
        chat_tools_called: tools,
        ...(CAPTURE_CONTENT
          ? {
              $ai_input_state: reply.question,
              $ai_output_state: reply.answer,
            }
          : {}),
      },
    },
  ];

  try {
    const response = await fetch(BATCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: TOKEN, batch: events }),
    });
    if (!response.ok) console.warn(`PostHog rejected the reply's events: ${response.status}`);
  } catch (error) {
    console.warn('Could not send the reply to PostHog:', error instanceof Error ? error.message : error);
  }
}
