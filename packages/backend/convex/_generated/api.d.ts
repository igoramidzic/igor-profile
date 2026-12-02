/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as agent from "../agent.js";
import type * as chat from "../chat.js";
import type * as lib_analytics from "../lib/analytics.js";
import type * as lib_config from "../lib/config.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_prompt from "../lib/prompt.js";
import type * as lib_screen from "../lib/screen.js";
import type * as lib_tools from "../lib/tools.js";
import type * as lib_transcript from "../lib/transcript.js";
import type * as pages from "../pages.js";
import type * as turns from "../turns.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  agent: typeof agent;
  chat: typeof chat;
  "lib/analytics": typeof lib_analytics;
  "lib/config": typeof lib_config;
  "lib/limits": typeof lib_limits;
  "lib/prompt": typeof lib_prompt;
  "lib/screen": typeof lib_screen;
  "lib/tools": typeof lib_tools;
  "lib/transcript": typeof lib_transcript;
  pages: typeof pages;
  turns: typeof turns;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
