import { type ApplicationPage, findApplicationPage } from '@igor/profile';
import { applicationSuggestions, generalSuggestions, type PageSuggestion } from './suggestions';

/** What the popup says, and what it tells the agent, on a given page. */
export interface PopupConfig {
  /** Names the page when remembering that the popup was left open. */
  key: string;
  /**
   * The company application page the chat is on, if it is on one. Its slug is
   * sent to the backend, which gives the agent that application's context and
   * keeps a separate conversation for it. Every other page shares one general
   * conversation.
   */
  page?: ApplicationPage;
  /** Under the title, in my voice. */
  subtitle: string;
  /** The agent's opening line before any message, and the sentence under it. */
  greeting: string;
  blurb: string;
  placeholder: string;
  suggestions: PageSuggestion[];
}

/** `slug` is the page's path without slashes; the home page is the empty string. */
export function configFor(slug: string): PopupConfig {
  const page = findApplicationPage(slug);
  if (page) {
    return {
      key: slug,
      page,
      subtitle: `It knows my background and what I wrote for ${page.company}, and I've told it to be honest with you, gaps included.`,
      greeting: `Looking at Igor for ${page.company}?`,
      blurb: "I'm his agent. Ask about his work or how he'd fit, and I'll give you a straight answer.",
      placeholder: `Ask about my work or my fit for ${page.company}`,
      suggestions: applicationSuggestions(page),
    };
  }
  return {
    key: slug || 'home',
    subtitle:
      "It has read my résumé and project notes, and I've told it to be honest with you, gaps included.",
    greeting: "Curious about Igor's work?",
    blurb:
      "I'm his agent. Ask about his experience, his projects, or how he'd fit a role, and I'll give you a straight answer.",
    placeholder: 'Ask about my experience, skills, or fit for a role',
    suggestions: generalSuggestions(slug),
  };
}
