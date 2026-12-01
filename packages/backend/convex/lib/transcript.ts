import type Anthropic from '@anthropic-ai/sdk';

type MessageParam = Anthropic.Beta.BetaMessageParam;
type ContentBlock = Anthropic.Beta.BetaContentBlock;

// The model's view of a conversation is stored as Anthropic message params and
// is append-only: nothing already sent is ever rewritten.
//
// Thinking blocks are left out of what is stored. A thinking block is only
// valid for the exact system prompt and tools that produced it, so keeping
// them would make every conversation in progress fail the next time the
// prompt is edited and deployed. Dropping all of them is always allowed, and
// a hiring-chat answer does not depend on last turn's reasoning.

export function parseTranscript(json: string | undefined): MessageParam[] {
  return json ? (JSON.parse(json) as MessageParam[]) : [];
}

/** An assistant reply as it is stored for later turns: text and tool calls only. */
export function storedAssistantMessage(content: ContentBlock[]): MessageParam | null {
  const kept: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const block of content) {
    if (block.type === 'text' && block.text.trim()) {
      kept.push({ type: 'text', text: block.text });
    } else if (block.type === 'tool_use') {
      kept.push({ type: 'tool_use', id: block.id, name: block.name, input: block.input });
    }
  }
  return kept.length > 0 ? { role: 'assistant', content: kept } : null;
}
