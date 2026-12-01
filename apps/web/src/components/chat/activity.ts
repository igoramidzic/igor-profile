import type { IconName } from '@/lib/icons';
import { findApplicationPage } from '@igor/profile';

// Turns the agent's tool calls into something a visitor can read:
// "Reading about KeyBank" instead of read_profile({"section":"keybank"}).

const SECTIONS: Record<string, { name: string; icon: IconName }> = {
  keybank: { name: 'KeyBank', icon: 'job' },
  finnear: { name: 'Finnear', icon: 'wallet' },
  kualia: { name: 'Kualia', icon: 'piggy' },
  'foundations-it': { name: 'Foundations IT', icon: 'job' },
  vanguard: { name: 'Vanguard', icon: 'job' },
  'early-roles': { name: 'his early roles', icon: 'job' },
  skills: { name: 'his skills', icon: 'code' },
  'ai-workflow': { name: 'how he works with AI agents', icon: 'robot' },
  education: { name: 'his education', icon: 'education' },
  'older-projects': { name: 'his older projects', icon: 'folder' },
  logistics: { name: 'working arrangements', icon: 'location' },
  'honest-assessment': { name: 'his strengths and gaps', icon: 'scale' },
};

export interface ToolStep {
  icon: IconName;
  /** While it runs: "Reading about KeyBank". */
  running: string;
  /** Afterwards: "Read about KeyBank". */
  done: string;
  /** If it could not be done: "Couldn't open his Hex page". */
  failed: string;
}

/** `input` is the tool's arguments as JSON. It can be incomplete while the model is still writing it. */
export function describeTool(name: string, input: string): ToolStep {
  const step = describe(name, input);
  // "Read his Hex page" -> "Couldn't read his Hex page".
  const [verb, ...rest] = step.done.split(' ');
  return { ...step, failed: `Couldn't ${verb.toLowerCase()} ${rest.join(' ')}` };
}

function describe(name: string, input: string): Omit<ToolStep, 'failed'> {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(input || '{}');
  } catch {
    // Still streaming; fall through to the generic wording.
  }

  if (name === 'read_profile') {
    const section = typeof args.section === 'string' ? SECTIONS[args.section] : undefined;
    if (!section) {
      return { icon: 'document', running: 'Reading his background', done: 'Read his background' };
    }
    return {
      icon: section.icon,
      running: `Reading about ${section.name}`,
      done: `Read about ${section.name}`,
    };
  }

  if (name === 'list_applications') {
    const company = typeof args.company === 'string' && args.company.trim();
    return {
      icon: 'applications',
      running: company ? `Checking his ${company} application` : 'Checking his applications',
      done: company ? `Checked his ${company} application` : 'Checked his applications',
    };
  }

  if (name === 'read_application_page') {
    const company = typeof args.slug === 'string' && findApplicationPage(args.slug)?.company;
    return {
      icon: 'document',
      running: company ? `Reading his ${company} page` : 'Reading an application page',
      done: company ? `Read his ${company} page` : 'Read an application page',
    };
  }

  return { icon: 'document', running: 'Looking something up', done: 'Looked something up' };
}

/** "4s", "1m 5s". */
export function formatDuration(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
