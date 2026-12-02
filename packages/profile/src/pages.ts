import { type ApplicationRole, applications } from './applications';
import { GENERATED_PAGES } from './pages.generated';

// The company application pages (amidzic.me/<slug>), joined with what is on
// record about each application. The popup chat on those pages and the agent
// behind it both use this: the page's slug is the only thing the browser sends
// to say where a conversation is happening, and it has to be one of these.

export interface ApplicationPage {
  slug: string;
  company: string;
  /** Roles with a submitted application. Empty if nothing is on record for this company yet. */
  roles: ApplicationRole[];
  /** The resume PDFs tailored for this company, as site paths (`/<slug>/<file>.pdf`). */
  resumes: readonly string[];
}

export const applicationPages: ApplicationPage[] = GENERATED_PAGES.map((page) => {
  const application = applications.find((entry) => entry.slug === page.slug);
  return {
    slug: page.slug,
    // The applications list has the name as I write it; the page title is the fallback.
    company: application?.company ?? page.company,
    roles: application?.roles ?? [],
    resumes: page.resumes,
  };
});

export const APPLICATION_PAGE_SLUGS = applicationPages.map((page) => page.slug);

export function findApplicationPage(slug: string | undefined): ApplicationPage | undefined {
  return slug ? applicationPages.find((page) => page.slug === slug) : undefined;
}

/** Every resume PDF on the site. The chat shows a link to one of these as a download button. */
export const RESUME_PATHS: ReadonlySet<string> = new Set(
  applicationPages.flatMap((page) => page.resumes),
);
