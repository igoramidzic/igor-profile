// Every application I've submitted, shown in the "Applications" menu on the
// home page and readable by the site's agent (the `list_applications` tool).
//
// The source of truth is the tracker in my notes; this file is the public copy.
// Add a company once its application is submitted. Set `slug` when the company
// has a landing page at amidzic.me/<slug>, and the row links to it. Set `logo`
// so the row shows the company's mark.

export type ApplicationStatus = 'applied' | 'interviewing' | 'offer' | 'closed';

export interface ApplicationRole {
  title: string;
  status: ApplicationStatus;
}

export interface Application {
  company: string;
  /** Landing page slug (amidzic.me/<slug>), if the company has one. */
  slug?: string;
  /**
   * The company's logo in the menu: a simple-icons slug (simpleicons.org), or
   * a path to an image under apps/web/public (e.g. "/logos/companies/hex.svg").
   * Without one the row shows the company's initial.
   */
  logo?: string;
  /** Date of the first application, YYYY-MM-DD. */
  applied: string;
  roles: ApplicationRole[];
}

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  closed: 'Closed',
};

/** Further along first: this is the order the menu lists companies in. */
const STATUS_RANK: Record<ApplicationStatus, number> = {
  offer: 0,
  interviewing: 1,
  applied: 2,
  closed: 3,
};

export const applications: Application[] = [
  {
    company: 'Anthropic',
    logo: 'anthropic',
    slug: 'anthropic',
    applied: '2026-11-29',
    roles: [{ title: 'Senior Software Engineer, Full-stack', status: 'applied' }],
  },
  {
    company: 'Apple',
    logo: 'apple',
    slug: 'apple',
    applied: '2026-11-29',
    roles: [
      { title: 'Sr Frontend Engineer (AI Experiences)', status: 'applied' },
      { title: 'Frontend Engineer (AI Experiences)', status: 'applied' },
      { title: 'Senior Full Stack Web Engineer', status: 'applied' },
      { title: 'Full Stack Software Engineer, Developer Publications', status: 'applied' },
    ],
  },
  {
    company: 'Brex',
    logo: 'brex',
    slug: 'brex',
    applied: '2026-11-29',
    roles: [{ title: 'Senior Software Engineer, Frontend', status: 'applied' }],
  },
  {
    company: 'Campfire',
    logo: '/logos/companies/campfire.png',
    slug: 'campfire',
    applied: '2026-11-29',
    roles: [{ title: 'Software Engineer', status: 'applied' }],
  },
  {
    company: 'Cognition',
    logo: '/logos/companies/cognition.png',
    applied: '2026-10-06',
    roles: [
      { title: 'Product Engineer', status: 'applied' },
      { title: 'Software Engineer', status: 'applied' },
      { title: 'Software Engineer, Infrastructure', status: 'applied' },
    ],
  },
  {
    company: 'Copilot Money',
    logo: '/logos/companies/copilot-money.png',
    slug: 'copilot-money',
    applied: '2026-11-30',
    roles: [{ title: 'Senior Fullstack Engineer', status: 'applied' }],
  },
  {
    company: 'Customer.io',
    logo: '/logos/companies/customer-io.svg',
    slug: 'customer-io',
    applied: '2026-11-29',
    roles: [{ title: 'Senior Software Engineer, Product/AI', status: 'applied' }],
  },
  {
    company: 'Discord',
    logo: 'discord',
    slug: 'discord',
    applied: '2026-11-30',
    roles: [{ title: 'Senior Software Engineer, Consumer Revenue', status: 'applied' }],
  },
  {
    company: 'Gamma',
    logo: '/logos/companies/gamma.svg',
    slug: 'gamma',
    applied: '2026-11-29',
    roles: [{ title: 'Software Engineer, Frontend', status: 'applied' }],
  },
  {
    company: 'Google',
    logo: 'google',
    slug: 'google',
    applied: '2026-11-29',
    roles: [
      { title: 'Senior Software Engineer, Full Stack, Gemini Enterprise', status: 'applied' },
      { title: 'Senior UX Engineer, Search Ads', status: 'applied' },
      { title: 'Senior Software Engineer, Full Stack, Forecasting and Projections', status: 'applied' },
    ],
  },
  {
    company: 'Hex',
    logo: '/logos/companies/hex.svg',
    slug: 'hex',
    applied: '2026-11-29',
    roles: [{ title: 'Software Engineer, Fullstack', status: 'applied' }],
  },
  {
    company: 'Linear',
    logo: 'linear',
    slug: 'linear',
    applied: '2026-11-29',
    roles: [
      { title: 'Senior / Staff Product Engineer', status: 'applied' },
      { title: 'Product Engineer', status: 'applied' },
    ],
  },
  {
    company: 'Massive',
    logo: '/logos/companies/massive.png',
    slug: 'massive',
    applied: '2026-11-30',
    roles: [{ title: 'SWE Expert (AI training project)', status: 'applied' }],
  },
  {
    company: 'Mercury',
    logo: '/logos/companies/mercury.png',
    slug: 'mercury',
    applied: '2026-11-29',
    roles: [{ title: 'Senior Full-Stack Engineer', status: 'applied' }],
  },
  {
    company: 'OpenAI',
    logo: 'openai',
    slug: 'openai',
    applied: '2026-11-29',
    roles: [
      { title: 'Software Engineer, Full Stack (People Innovation Labs)', status: 'applied' },
      { title: 'Software Engineer, Full Stack, Dots', status: 'applied' },
      { title: 'Software Engineer, Full Stack, ChatGPT Voice', status: 'applied' },
    ],
  },
  {
    company: 'Owner',
    logo: '/logos/companies/owner.png',
    slug: 'owner',
    applied: '2026-11-29',
    roles: [{ title: 'Senior Software Engineer, Full-Stack', status: 'applied' }],
  },
  {
    company: 'Perplexity',
    logo: 'perplexity',
    slug: 'perplexity',
    applied: '2026-11-30',
    roles: [{ title: 'Member of Technical Staff (Software Engineer, Monetization)', status: 'applied' }],
  },
  {
    company: 'Plaid',
    logo: '/logos/companies/plaid.png',
    applied: '2026-10-06',
    roles: [{ title: 'Senior Software Engineer, Full Stack', status: 'applied' }],
  },
  {
    company: 'Reddit',
    logo: 'reddit',
    slug: 'reddit',
    applied: '2026-11-29',
    roles: [
      { title: 'Senior Frontend Software Engineer, Consumer Engineering', status: 'applied' },
      { title: 'Senior Frontend Engineer, Ads Creative', status: 'applied' },
      { title: 'Senior Frontend Engineer, Ads Formats', status: 'applied' },
    ],
  },
  {
    company: 'Riot Games',
    logo: 'riotgames',
    slug: 'riot',
    applied: '2026-11-30',
    roles: [
      { title: 'Senior Software Engineer, Riot Client', status: 'applied' },
      { title: 'Staff Software Engineer, Enterprise AI', status: 'closed' },
    ],
  },
  {
    company: 'SpaceX',
    logo: 'spacex',
    slug: 'spacex',
    applied: '2026-11-29',
    roles: [
      { title: 'Sr. Full Stack Engineer, Finance', status: 'applied' },
      { title: 'Sr. Software Engineer (Starlink Enterprise)', status: 'applied' },
      { title: 'Sr. Full Stack Software Engineer (Starlink)', status: 'applied' },
    ],
  },
  {
    company: 'Supabase',
    logo: 'supabase',
    applied: '2026-11-27',
    roles: [{ title: 'Software Engineer, AI Tooling', status: 'applied' }],
  },
  {
    company: 'Tesla',
    logo: 'tesla',
    slug: 'tesla',
    applied: '2026-11-29',
    roles: [
      { title: 'Sr. Fullstack Software Engineer, Energy Products Software', status: 'applied' },
      { title: 'Sr. Full Stack Engineer, Supply Chain Applications', status: 'applied' },
      { title: 'Frontend Software Engineer, Vehicle Test Data Platforms', status: 'applied' },
      { title: 'Staff Fullstack Software Engineer, Powerwall Sales Tools', status: 'applied' },
    ],
  },
  {
    company: 'Warp',
    logo: 'warp',
    slug: 'warp',
    applied: '2026-11-30',
    roles: [{ title: 'Senior Software Engineer, Product', status: 'applied' }],
  },
  {
    company: 'xAI',
    logo: '/logos/companies/xai.png',
    slug: 'xai',
    applied: '2026-11-29',
    roles: [
      { title: 'Sr. Software Engineer, X Money', status: 'applied' },
      { title: 'Sr. Web Engineer (X)', status: 'applied' },
    ],
  },
  {
    company: 'YNAB',
    logo: '/logos/companies/ynab.png',
    slug: 'ynab',
    applied: '2026-11-29',
    roles: [{ title: 'Software Engineer (registered interest)', status: 'applied' }],
  },
];

/** A company's overall status: the furthest-along of its roles. */
export function companyStatus(application: Application): ApplicationStatus {
  return application.roles
    .map((role) => role.status)
    .reduce((best, status) => (STATUS_RANK[status] < STATUS_RANK[best] ? status : best), 'closed');
}

/** Companies for the menu: furthest along first, then alphabetical. */
export function sortedApplications(): Application[] {
  return [...applications].sort(
    (a, b) =>
      STATUS_RANK[companyStatus(a)] - STATUS_RANK[companyStatus(b)] ||
      a.company.localeCompare(b.company),
  );
}
