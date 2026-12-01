import { v } from 'convex/values';
import { internalMutation, internalQuery } from './_generated/server';

// A small cache of the application pages' Markdown copies, read and written by
// the agent's `read_application_page` tool (lib/tools.ts).

export const cached = internalQuery({
  args: { slug: v.string() },
  returns: v.union(v.null(), v.object({ markdown: v.string(), fetchedAt: v.number() })),
  handler: async (ctx, { slug }) => {
    const entry = await ctx.db
      .query('pageCache')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();
    return entry ? { markdown: entry.markdown, fetchedAt: entry.fetchedAt } : null;
  },
});

export const store = internalMutation({
  args: { slug: v.string(), markdown: v.string() },
  returns: v.null(),
  handler: async (ctx, { slug, markdown }) => {
    const entry = await ctx.db
      .query('pageCache')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();
    if (entry) await ctx.db.patch(entry._id, { markdown, fetchedAt: Date.now() });
    else await ctx.db.insert('pageCache', { slug, markdown, fetchedAt: Date.now() });
    return null;
  },
});
