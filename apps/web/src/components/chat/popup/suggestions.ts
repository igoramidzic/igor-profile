import type { IconName } from '@/lib/icons';
import type { ApplicationPage } from '@igor/profile';

export interface PageSuggestion {
  icon: IconName;
  /** What the button says. Short, so it fits the popup. */
  label: string;
  /** What is sent: the same question, spelled out in full. */
  prompt: string;
  /** Put the prompt in the text box instead of sending it, for the visitor to finish. */
  fill?: boolean;
}

const STRONGEST: PageSuggestion = {
  icon: 'scale',
  label: 'What is Igor strongest at?',
  prompt: 'What is Igor strongest at, and what is the evidence for it?',
};
const THIN: PageSuggestion = {
  icon: 'warning',
  label: 'Where is his experience thin?',
  prompt: "Where is Igor's experience thin? What should I probe in an interview?",
};
const AGENTS: PageSuggestion = {
  icon: 'robot',
  label: 'How does he work with AI agents?',
  prompt: 'How does Igor work with AI coding agents day to day?',
};
const JOB_DESCRIPTION: PageSuggestion = {
  icon: 'document',
  label: 'Check his fit for a role (paste a job description)',
  prompt: "Here's a job description. Is Igor a fit for it?\n\n",
  fill: true,
};

/** The question a visitor reading one of the pages about my past work is likeliest to have. */
const ABOUT_THIS_PAGE: Record<string, PageSuggestion> = {
  keybank: {
    icon: 'job',
    label: 'What did he build at KeyBank?',
    prompt: 'What did Igor build at KeyBank, and what was his own part in it?',
  },
  finnear: {
    icon: 'wallet',
    label: 'How far along is Finnear?',
    prompt: 'What is Finnear, how is it built, and how far along is it, honestly?',
  },
  kualia: {
    icon: 'piggy',
    label: 'Why did he shut Kualia down?',
    prompt: 'What was Kualia, how far did it get, and why did Igor shut it down?',
  },
  'foundations-it': {
    icon: 'job',
    label: 'What did he do at Foundations IT?',
    prompt: 'What did Igor do at Foundations IT, including leading the team?',
  },
  vanguard: {
    icon: 'job',
    label: 'What did he work on at Vanguard?',
    prompt: 'What did Igor work on at Vanguard?',
  },
  usf: {
    icon: 'education',
    label: 'What did he study at USF?',
    prompt: 'What did Igor study at USF, and what has he carried from it?',
  },
};

/** Opening questions for the home page and the pages about my past work. */
export function generalSuggestions(slug: string): PageSuggestion[] {
  const about = ABOUT_THIS_PAGE[slug];
  return about ? [about, STRONGEST, THIN, JOB_DESCRIPTION] : [STRONGEST, THIN, AGENTS, JOB_DESCRIPTION];
}

/** Opening questions for a company's page: what someone from that company would want to ask. */
export function applicationSuggestions(page: ApplicationPage): PageSuggestion[] {
  const { company, roles } = page;
  const open = roles.filter((role) => role.status !== 'closed');
  const titles = (open.length > 0 ? open : roles).map((role) => role.title);
  // Prepared roles are ready but not submitted, so the question must not say he applied.
  const submitted = open.some((role) => role.status !== 'prepared');

  const fit: PageSuggestion =
    titles.length > 1
      ? {
          icon: 'scale',
          label: `Which ${company} role fits him best?`,
          prompt: `Igor ${submitted ? 'applied to' : 'has prepared applications for'} ${titles.length} roles at ${company}: ${titles.join('; ')}. Which one fits his record best, and why?`,
        }
      : {
          icon: 'scale',
          label: `Why is he a fit for ${company}?`,
          prompt: titles[0]
            ? `Why is Igor a good fit for the ${titles[0]} role at ${company}? Be specific about what in his record matches.`
            : `Why would Igor be a good fit for the role on this ${company} page? Be specific about what in his record matches.`,
        };

  return [
    fit,
    {
      icon: 'code',
      label: "What has he built that's relevant?",
      prompt: `What has Igor built that is most relevant to the work at ${company}?`,
    },
    {
      icon: 'warning',
      label: 'Where would he need to ramp up?',
      prompt: `Where would Igor need to ramp up at ${company}? Give me the honest gaps for ${titles.length > 1 ? 'these roles' : 'this role'}.`,
    },
    {
      icon: 'robot',
      label: 'How does he work with AI agents?',
      prompt: `How does Igor work with AI coding agents, and what would that mean for a team at ${company}?`,
    },
  ];
}
