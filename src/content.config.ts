import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// One Markdown file per company you apply to: src/content/jobs/<slug>.md
// becomes amidzic.me/<slug>. Files starting with "_" are skipped.
const jobs = defineCollection({
  loader: glob({ pattern: '**/[^_]*.md', base: './src/content/jobs' }),
  schema: z.object({
    /** company name as it should appear on the page, e.g. "Linear" */
    company: z.string(),
    /** the role(s) applied for at this company */
    roles: z.array(z.string()).min(1),
    /** date of the first application, YYYY-MM-DD */
    applied: z.coerce.date(),
  }),
});

export const collections = { jobs };
