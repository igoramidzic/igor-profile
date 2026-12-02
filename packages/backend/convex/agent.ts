import Anthropic from '@anthropic-ai/sdk';
import { type Infer, v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import {
  AGENT_EFFORT,
  AGENT_MAX_ITERATIONS,
  AGENT_MAX_TOKENS,
  AGENT_MODEL,
} from './lib/config';
import { captureReply, type Generation, type Reply } from './lib/analytics';
import { pageContext, systemPrompt } from './lib/prompt';
import { shouldRemove } from './lib/screen';
import { createAgentTools } from './lib/tools';
import { parseTranscript, storedAssistantMessage } from './lib/transcript';
import type { partValidator } from './schema';

type Part = Infer<typeof partValidator>;
type MessageParam = Anthropic.Beta.BetaMessageParam;

/** How often the reply-so-far is written to the database while streaming. */
const SAVE_INTERVAL_MS = 150;

/** How often the action checks whether the visitor pressed stop. */
const STOP_CHECK_MS = 600;

const STOPPED_NOTE = '[The visitor stopped this reply before it was written.]';
const REFUSED_TEXT =
  "I can't help with that. I'm glad to answer questions about Igor's work and experience.";
const EMPTY_TEXT = "I wasn't able to finish that answer. Could you ask again?";

/**
 * True when the API turned the request down because the workspace's spending
 * limit for the month is used up (or the account has a billing problem). The
 * chat is then closed until the limit resets, which is different from being
 * busy: retrying will not help.
 */
function outOfBudget(error: unknown): boolean {
  if (!(error instanceof Anthropic.APIError)) return false;
  // The API's own signals: a "..._spend_limit_reached" code on a 429, or a 402 billing error.
  if (error.errorCode?.endsWith('spend_limit_reached') || error.type === 'billing_error') return true;
  // A limit set on the workspace in the Console has no code of its own yet. It
  // arrives as a plain 400 whose message says the usage limits were reached, so
  // this one case is matched on the wording, as narrowly as possible.
  return (
    error instanceof Anthropic.BadRequestError &&
    /reached your specified (workspace )?API usage limits/i.test(error.apiMessage ?? error.message)
  );
}

/**
 * Answers one visitor message: screens it, then runs the model with its tools,
 * saving the reply to the database as it streams. The visitor's browser is
 * subscribed to that row, so this keeps going (and stays visible) whether or
 * not they are still on the page.
 */
export const respond = internalAction({
  args: {
    threadId: v.id('threads'),
    userMessageId: v.id('messages'),
    assistantMessageId: v.id('messages'),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { threadId, userMessageId, assistantMessageId } = args;
    const turn = await ctx.runQuery(internal.turns.begin, { threadId, userMessageId });
    if (!turn) return null;

    const parts: Part[] = [];
    const startedAt = Date.now();
    const generations: Generation[] = [];
    /** Sends this reply to PostHog, if the visitor's browser gave an id to file it under. */
    const report = async (outcome: Reply['outcome'], answer: string, error?: string) => {
      if (!turn.analyticsId) return;
      await captureReply({
        distinctId: turn.analyticsId,
        traceId: assistantMessageId,
        threadId,
        page: turn.page,
        outcome,
        error,
        // A removed message's text is erased from the database; it isn't sent either.
        question: outcome === 'removed' ? '' : turn.userText,
        answer,
        generations,
        latencyMs: Date.now() - startedAt,
      });
    };
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error('ANTHROPIC_API_KEY is not set on this Convex deployment.');
      await ctx.runMutation(internal.turns.fail, {
        assistantMessageId,
        error: 'not_configured',
        parts,
      });
      return null;
    }
    const client = new Anthropic({ apiKey });

    let stopRequested = false;
    // The request currently streaming, so a stop can cut it off mid-thought.
    let activeStream: { abort: () => void } | null = null;
    // Checked on a timer as well as on every save: the model can think for
    // several seconds without sending anything, and stop should not wait for it.
    const stopWatcher = setInterval(() => {
      if (stopRequested) return;
      void ctx
        .runQuery(internal.turns.shouldStop, { assistantMessageId })
        .then((stop) => {
          if (stop && !stopRequested) {
            stopRequested = true;
            activeStream?.abort();
          }
        })
        .catch(() => {});
    }, STOP_CHECK_MS);

    try {
      if (await shouldRemove(client, turn.userText)) {
        await ctx.runMutation(internal.turns.remove, {
          threadId,
          userMessageId,
          assistantMessageId,
        });
        await report('removed', '');
        return null;
      }

      const context = turn.page ? pageContext(turn.page) : null;
      const userMessage: MessageParam = { role: 'user', content: turn.userText };
      // What this turn adds to the model's history, built up as rounds complete.
      const turnMessages: MessageParam[] = [userMessage];

      let unsaved = false;
      let savedAt = 0;
      const save = async (force = false) => {
        if (!force && (!unsaved || Date.now() - savedAt < SAVE_INTERVAL_MS)) return;
        unsaved = false;
        savedAt = Date.now();
        const { stop } = await ctx.runMutation(internal.turns.progress, {
          assistantMessageId,
          parts,
        });
        stopRequested ||= stop;
      };
      /** Tools run between rounds and are instant, so "running" ends when the next round starts. */
      const settleTools = () => {
        for (const part of parts) {
          if (part.type === 'tool' && part.state === 'running') {
            part.state = 'done';
            unsaved = true;
          }
        }
      };

      const runner = client.beta.messages.toolRunner({
        model: AGENT_MODEL,
        max_tokens: AGENT_MAX_TOKENS,
        // If a safety classifier declines a request, the API retries it on
        // another model inside the same call instead of failing the reply.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // "summarized" returns readable reasoning for the UI to show.
        thinking: { type: 'adaptive', display: 'summarized' },
        output_config: { effort: AGENT_EFFORT },
        // Caches the conversation so far between requests.
        cache_control: { type: 'ephemeral' },
        system: [
          // The tools and this block are the same for every visitor on every
          // page, so they are cached once and shared.
          {
            type: 'text',
            text: systemPrompt(new Date().toISOString().slice(0, 10)),
            cache_control: { type: 'ephemeral' },
          },
          // On a company's page, what the agent should know about where it is.
          ...(context ? [{ type: 'text' as const, text: context }] : []),
        ],
        tools: createAgentTools(ctx),
        messages: [...parseTranscript(turn.transcript), userMessage],
        stream: true,
        max_iterations: AGENT_MAX_ITERATIONS,
      });

      let refused = false;
      try {
        rounds: for await (const stream of runner) {
          if (stopRequested) break;
          const roundStartedAt = Date.now();
          activeStream = stream;
          settleTools();
          // Content block index in this response -> the part it is filling in.
          const open = new Map<number, { part: Part; startedAt: number }>();

          for await (const event of stream) {
            if (event.type === 'content_block_start') {
              const block = event.content_block;
              let part: Part | null = null;
              if (block.type === 'thinking') {
                part = { type: 'reasoning', text: block.thinking, done: false };
              } else if (block.type === 'text') {
                part = { type: 'text', text: block.text };
              } else if (block.type === 'tool_use') {
                part = { type: 'tool', id: block.id, name: block.name, input: '', state: 'running' };
              }
              if (part) {
                parts.push(part);
                open.set(event.index, { part, startedAt: Date.now() });
                unsaved = true;
              }
            } else if (event.type === 'content_block_delta') {
              const part = open.get(event.index)?.part;
              const delta = event.delta;
              if (part?.type === 'reasoning' && delta.type === 'thinking_delta') {
                part.text += delta.thinking;
                unsaved = true;
              } else if (part?.type === 'text' && delta.type === 'text_delta') {
                part.text += delta.text;
                unsaved = true;
              } else if (part?.type === 'tool' && delta.type === 'input_json_delta') {
                part.input += delta.partial_json;
              }
            } else if (event.type === 'content_block_stop') {
              const entry = open.get(event.index);
              if (entry?.part.type === 'reasoning') {
                if (entry.part.text.trim()) {
                  entry.part.done = true;
                  entry.part.durationMs = Date.now() - entry.startedAt;
                } else {
                  // The model thought without producing a summary: nothing to show.
                  parts.splice(parts.indexOf(entry.part), 1);
                }
                unsaved = true;
              } else if (entry?.part.type === 'tool') {
                unsaved = true;
              }
            }

            await save();
            if (stopRequested) {
              stream.abort();
              break rounds;
            }
          }

          if (stopRequested) break;
          const message = await stream.finalMessage();
          generations.push({
            model: message.model,
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
            cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
            cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
            latencyMs: Date.now() - roundStartedAt,
            stopReason: message.stop_reason,
            tools: message.content.flatMap((block) => (block.type === 'tool_use' ? [block.name] : [])),
          });
          if (message.stop_reason === 'refusal') {
            refused = true;
            break;
          }
          const callsTools = message.content.some((block) => block.type === 'tool_use');
          if (callsTools && message.stop_reason === 'max_tokens') {
            throw new Error('The reply was cut off in the middle of a tool call.');
          }
          const stored = storedAssistantMessage(message.content);
          if (stored) turnMessages.push(stored);
          if (callsTools) {
            // Runs the tools (once: the runner reuses this result for its next request).
            const results = await runner.generateToolResponse();
            if (results) {
              turnMessages.push(results);
              // A tool that failed shows as failed in the trail, not as done.
              for (const block of typeof results.content === 'string' ? [] : results.content) {
                if (block.type !== 'tool_result' || !block.is_error) continue;
                const part = parts.find(
                  (entry) => entry.type === 'tool' && entry.id === block.tool_use_id,
                );
                if (part?.type === 'tool') {
                  part.state = 'error';
                  unsaved = true;
                }
              }
            }
          }
        }
      } catch (error) {
        // Cutting the request off on stop surfaces here as an abort error.
        if (!stopRequested) throw error;
      }
      activeStream = null;
      settleTools();

      const writtenText = parts
        .filter((part) => part.type === 'text')
        .map((part) => part.text)
        .join('\n\n')
        .trim();

      if (stopRequested) {
        // Record what the visitor saw, without any half-finished tool calls.
        await ctx.runMutation(internal.turns.finish, {
          threadId,
          assistantMessageId,
          parts: parts.map((part) =>
            part.type === 'reasoning' && !part.done ? { ...part, done: true } : part,
          ),
          status: 'stopped',
          turn: JSON.stringify([
            userMessage,
            { role: 'assistant', content: writtenText || STOPPED_NOTE },
          ] satisfies MessageParam[]),
        });
        await report('stopped', writtenText);
        return null;
      }

      if (refused || !writtenText) {
        const text = refused ? REFUSED_TEXT : EMPTY_TEXT;
        await ctx.runMutation(internal.turns.finish, {
          threadId,
          assistantMessageId,
          parts: [...parts.filter((part) => part.type !== 'text'), { type: 'text', text }],
          status: 'complete',
          turn: JSON.stringify([
            userMessage,
            { role: 'assistant', content: text },
          ] satisfies MessageParam[]),
        });
        await report(refused ? 'refused' : 'empty', text);
        return null;
      }

      await ctx.runMutation(internal.turns.finish, {
        threadId,
        assistantMessageId,
        parts,
        status: 'complete',
        turn: JSON.stringify(turnMessages),
      });
      await report('complete', writtenText);
    } catch (error) {
      // Logged for the Convex dashboard. The visitor's text is deliberately left out.
      console.error('Agent reply failed:', error instanceof Error ? error.message : error);
      let code: 'not_configured' | 'busy' | 'budget' | 'unknown' = 'unknown';
      if (outOfBudget(error)) {
        code = 'budget';
      } else if (
        error instanceof Anthropic.AuthenticationError ||
        error instanceof Anthropic.PermissionDeniedError
      ) {
        code = 'not_configured';
      } else if (
        error instanceof Anthropic.RateLimitError ||
        error instanceof Anthropic.InternalServerError ||
        error instanceof Anthropic.APIConnectionError
      ) {
        code = 'busy';
      }
      await ctx.runMutation(internal.turns.fail, {
        assistantMessageId,
        error: code,
        parts: parts.map((part) => {
          if (part.type === 'reasoning') return { ...part, done: true };
          if (part.type === 'tool' && part.state === 'running') return { ...part, state: 'error' as const };
          return part;
        }),
      });
      await report('failed', '', code);
    } finally {
      clearInterval(stopWatcher);
    }
    return null;
  },
});
