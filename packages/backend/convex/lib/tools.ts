import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import {
  APPLICATION_PAGE_SLUGS,
  applications,
  companyStatus,
  findApplicationPage,
  findSection,
  SECTION_IDS,
  STATUS_LABEL,
} from '@igor/profile';
import { z } from 'zod';
import { internal } from '../_generated/api';
import type { ActionCtx } from '../_generated/server';
import { PAGE_CACHE_MS, PAGE_MAX_CHARS, SITE_URL } from './config';

// The agent's tools. They only read: data that ships with the site, and the
// site's own published pages. They are safe to run for any visitor and cannot
// be made to do anything else.

const readProfile = betaZodTool({
  name: 'read_profile',
  description:
    "Read one section of Igor's background in full: a job, a project, his skills, how he works, or the honest assessment of his strengths and gaps. Call this before answering anything specific, and call it several times in parallel when a question spans sections. Returns the section's text.",
  inputSchema: z.object({
    section: z
      .enum(SECTION_IDS as [string, ...string[]])
      .describe('The id of the section to read, from the list in your instructions.'),
  }),
  eager_input_streaming: true,
  run: ({ section }) => {
    const found = findSection(section);
    return found ? `# ${found.title}\n\n${found.body}` : `There is no section named "${section}".`;
  },
});

const listApplications = betaZodTool({
  name: 'list_applications',
  description:
    'List the companies Igor has applied to or prepared an application for, the roles, and where each application stands (Prepared, Applied, Interviewing, Offer, or Closed). Prepared means his resume, cover letter, and page are ready but nothing has been submitted, so never say he applied to a Prepared role. Use it when a visitor asks where he has applied, how an application is going, or whether he applied to a particular company. Pass a company name to narrow the list. Each entry includes the path of his landing page for that company and of the resume he tailored for it, when they exist.',
  inputSchema: z.object({
    company: z
      .string()
      .optional()
      .describe('Only return companies whose name contains this text. Omit to list all.'),
  }),
  eager_input_streaming: true,
  run: ({ company }) => {
    const needle = company?.trim().toLowerCase();
    const matches = applications.filter(
      (application) => !needle || application.company.toLowerCase().includes(needle),
    );
    if (matches.length === 0) {
      return needle
        ? `No application on record for a company matching "${company}".`
        : 'No applications on record.';
    }
    return matches
      .map((application) => {
        const roles = application.roles
          .map((role) => `  - ${role.title}: ${STATUS_LABEL[role.status]}`)
          .join('\n');
        const page = application.slug ? ` Landing page: /${application.slug}` : '';
        const resumes = findApplicationPage(application.slug)?.resumes ?? [];
        const resumeLine = resumes.length > 0 ? `\n  Resume: ${resumes.join(', ')}` : '';
        const status = companyStatus(application);
        const dated =
          status === 'prepared'
            ? `prepared ${application.applied}, not submitted yet`
            : `first applied ${application.applied}`;
        return `${application.company} (${STATUS_LABEL[status]}, ${dated}).${page}\n${roles}${resumeLine}`;
      })
      .join('\n\n');
  },
});

/** Fetches a page's Markdown copy from the site. Null if it cannot be read. */
async function fetchPageMarkdown(slug: string): Promise<string | null> {
  try {
    const response = await fetch(`${SITE_URL}/${slug}.md`, {
      headers: { Accept: 'text/markdown' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('markdown') && !type.includes('text/plain')) return null;
    const text = (await response.text()).trim();
    return text ? text.slice(0, PAGE_MAX_CHARS) : null;
  } catch {
    return null;
  }
}

/**
 * The tools for one reply. `read_application_page` needs the action's context
 * to reach its cache in the database, so the set is built per request; the
 * definitions the model sees are the same every time, which keeps the prompt
 * cache valid.
 */
export function createAgentTools(ctx: ActionCtx) {
  const readApplicationPage = betaZodTool({
    name: 'read_application_page',
    description:
      "Read the page Igor wrote for one company he is applying to, as published on this site: the role, why that company, how his experience and stack line up with it, and his cover letter. Use it when the visitor asks about a specific company or role, about his fit there, or is chatting from that company's page. The page is Igor's own pitch, so pair it with read_profile for the full record, and use list_applications (not this page) to say whether an application was submitted. Returns the page as Markdown.",
    inputSchema: z.object({
      slug: z
        .enum(APPLICATION_PAGE_SLUGS as [string, ...string[]])
        .describe("The company page to read, by its slug (the page's path without the slash)."),
    }),
    eager_input_streaming: true,
    run: async ({ slug }) => {
      const page = findApplicationPage(slug);
      if (!page) return `There is no application page named "${slug}".`;

      const cached = await ctx.runQuery(internal.pages.cached, { slug });
      if (cached && Date.now() - cached.fetchedAt < PAGE_CACHE_MS) return cached.markdown;

      const markdown = await fetchPageMarkdown(slug);
      if (markdown) {
        await ctx.runMutation(internal.pages.store, { slug, markdown });
        return markdown;
      }
      // An older copy beats nothing.
      if (cached) return cached.markdown;
      // Thrown so the result is marked as an error: the model is told the read
      // failed, and the chat shows the step as failed rather than done.
      throw new Error(
        `The ${page.company} page could not be opened just now. Answer from the profile sections instead, and tell the visitor you could not open the page.`,
      );
    },
  });

  return [readProfile, listApplications, readApplicationPage];
}
