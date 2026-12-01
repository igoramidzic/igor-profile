/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** URL of the Convex deployment the chat talks to. Empty if the site was built without one. */
  readonly PUBLIC_CONVEX_URL: string;
}
