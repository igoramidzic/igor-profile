import { ConvexProvider, ConvexReactClient } from 'convex/react';
import { useState } from 'react';
import { ChatPanel } from './ChatPanel';

// The chat on the home page, as an Astro island. It talks to the Convex
// backend in packages/backend over a websocket, so the conversation is live:
// the reply streams in, and a reload resumes it.

const CONVEX_URL: string = import.meta.env.PUBLIC_CONVEX_URL ?? '';

export default function Chat() {
  const [client] = useState(() => (CONVEX_URL ? new ConvexReactClient(CONVEX_URL) : null));

  if (!client) {
    // Built without a backend URL (see astro.config.mjs). Say so rather than render a dead input.
    return (
      <section className="rounded-[1.25rem] border border-input bg-card px-5 py-5 shadow-[var(--shadow)] sm:px-6">
        <h2 className="font-semibold text-[1.0625rem] tracking-tight">Ask my agent</h2>
        <p className="mt-1 text-muted-foreground text-sm">
          The chat isn't connected right now. Everything it knows is on this page and the ones it
          links to.
        </p>
      </section>
    );
  }

  return (
    <ConvexProvider client={client}>
      <ChatPanel />
    </ConvexProvider>
  );
}
