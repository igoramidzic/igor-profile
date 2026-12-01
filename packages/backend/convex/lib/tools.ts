import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import {
  applications,
  companyStatus,
  findSection,
  SECTION_IDS,
  STATUS_LABEL,
} from '@igor/profile';
import { z } from 'zod';

// The agent's tools. Both only read data that ships with the site, so they are
// safe to run for any visitor and cannot be made to do anything else.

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
    'List the companies Igor has applied to, the roles, and where each application stands (Applied, Interviewing, Offer, or Closed). Use it when a visitor asks where he has applied, how an application is going, or whether he applied to a particular company. Pass a company name to narrow the list. Each entry includes the path of his landing page for that company when one exists.',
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
        return `${application.company} (${STATUS_LABEL[companyStatus(application)]}, first applied ${application.applied}).${page}\n${roles}`;
      })
      .join('\n\n');
  },
});

export const agentTools = [readProfile, listApplications];
