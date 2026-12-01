import { ConvexReactClient } from 'convex/react';

/** URL of the Convex deployment the chat talks to. Empty if the site was built without one. */
export const CONVEX_URL: string = import.meta.env.PUBLIC_CONVEX_URL ?? '';

/** A connection to the chat's backend, or null when the site has none to talk to. */
export function createConvexClient(): ConvexReactClient | null {
  return CONVEX_URL ? new ConvexReactClient(CONVEX_URL) : null;
}
