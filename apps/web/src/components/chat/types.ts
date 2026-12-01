import type { api } from '@igor/backend/api';
import type { FunctionReturnType } from 'convex/server';

export type Thread = FunctionReturnType<typeof api.chat.thread>;
export type ChatMessage = Thread['messages'][number];
export type Part = ChatMessage['parts'][number];
export type ReasoningPart = Extract<Part, { type: 'reasoning' }>;
export type ToolPart = Extract<Part, { type: 'tool' }>;
