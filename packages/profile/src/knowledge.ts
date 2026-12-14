// What the site's agent knows about me. Everything here is public-safe: it is
// the same material my resumes and this site draw on. Anything I would not put
// on a resume (phone, address, pay, demographics) is deliberately absent, so
// the agent cannot repeat it.
//
// `OVERVIEW` is always in the agent's prompt. The sections are read on demand
// through its `read_profile` tool, so each should stand on its own.

export const OVERVIEW = `
Igor Amidzic is a senior software engineer based in Tampa, Florida, working
professionally since 2018 (about eight years, plus internships from 2016).
He works across the full stack and is strongest on the frontend: TypeScript,
React, and Angular.

- Now: Senior Software Engineer at KeyBank (July 2022 to present, fully remote),
  currently building an internal AI agent platform for employees.
- On his own time: founder of Kualia, Inc. He is building Finnear
  (finnear.app), a personal finance app, and before that built and ran Kualia,
  an envelope budgeting app for web and iPhone that he has since shut down and
  open-sourced.
- Before: Software Developer, then Team Lead, at Foundations IT (2018 to 2022),
  with six months at Vanguard in 2021.
- Education: B.S. in Computer Science, University of South Florida, 2020.
- How he works: AI coding agents write his code. He decides what should exist,
  gives the agents context, reviews their work, and steers.
- Contact: LinkedIn (linkedin.com/in/igor-amidzic) or GitHub
  (github.com/igoramidzic).
`.trim();

export interface KnowledgeSection {
  id: string;
  title: string;
  /** One line telling the agent when this section is worth reading. */
  summary: string;
  body: string;
}

export const SECTIONS: KnowledgeSection[] = [
  {
    id: 'keybank',
    title: 'KeyBank (2022 to present)',
    summary: 'Current job: the internal AI agent platform and the business account opening platform, with numbers.',
    body: `
Role: Senior Software Engineer (frontend-leaning full stack), KeyBank, July 2022 to present. Fully remote.

Current work: an internal AI agent chat platform
- KeyBank employees use it to hand day-to-day work to specialized agents.
- Igor built and owns the complete React application.
- He also works on the backend: TypeScript and Express, Postgres, and Google ADK, including fetching users' chat sessions and collecting feedback on agent responses.
- Agent use cases so far: pulling related client information to help resolve cases, and giving external developers documentation about KeyBank's internal APIs.

Earlier work: the business account opening platform
- A greenfield Angular and TypeScript platform used by bankers to open business accounts. Igor spent about three years on it, wrote its first commit, helped shape the frontend architecture and product roadmap, and later took a lead role on it.
- He built core surfaces: navigation, progress tracking, product selection, cart review, and the complex applicant and business detail forms.
- Rollout: version 1 to 18 bankers, a version 2 pilot with 160 bankers, then nationwide to 1,500+ bankers.
- Result: opening a business account went from 60+ minutes to about 10.
- He owned frontend delivery end to end: UX details with design, API contracts with backend engineers (including flagging missing endpoints), acceptance criteria with the product owner, Jasmine/Karma unit tests, and Angular version upgrades.
- He also produced sprint analysis and recorded demos for stakeholders and executives.

Notes for accuracy
- The account opening work was a team effort; the 60-to-10-minute result is the platform's, which he helped build.
- This is regulated banking software: careful, compliance-aware delivery rather than fast consumer iteration.
`.trim(),
  },
  {
    id: 'finnear',
    title: 'Finnear (current side project)',
    summary: 'The personal finance app he is building now: what it does, the stack, the MCP server, and its honest status.',
    body: `
Finnear (finnear.app) is a personal finance app Igor is building through his company, Kualia, Inc. First commit October 2026.

Status, plainly: it is deployed but pre-launch. It has no users and no revenue yet. Treat it as evidence of what he can build alone, not of traction.

What it does
- Links checking, savings, credit card, loan, and investment accounts through Plaid, with balance history and holdings.
- Categorizes spending automatically: the user's own rules first, then rules learned from their corrections, then an OpenAI model, with Plaid's category as the fallback.
- Cleans up merchants: turns raw bank descriptions (like "SQ *TAKE 5 #0423") into the real merchant.
- Detects recurring transactions.
- Models paychecks from pay stubs (gross, deductions, taxes, employer contributions, net) and uses them for savings goals, 401(k) pace against IRS limits, loan payoff what-ifs, and retirement projections.
- Customizable dashboards, money-flow views, and "spaces" to keep household and business money apart.
- A remote MCP server with 50+ tools and OAuth sign-in, so Claude, ChatGPT, and other assistants can read and update a user's finances. Users can see and disconnect connected agents.

Stack
- React 19, TypeScript, Vite, TanStack Router, Tailwind CSS, Recharts.
- Convex backend, Clerk auth, Plaid with webhooks, OpenAI for categorization, PostHog analytics.
- Astro landing page; both frontends on Cloudflare Workers.
- pnpm monorepo with a shared planning-math package used by backend and web.
- Biome, Vitest (60+ test files), and GitHub Actions CI covering lint, typecheck, tests, and builds.

How it was built: with AI coding agents as the primary workflow. Igor directs and reviews; he does not hand-write the React.

The repository is private. More on the site: /finnear
`.trim(),
  },
  {
    id: 'kualia',
    title: 'Kualia (2023 to 2026, sunset)',
    summary: 'The envelope budgeting app he founded, ran with paying subscribers, shut down, and open-sourced. Includes traction numbers.',
    body: `
Kualia was an envelope budgeting app for web and iPhone that Igor designed, built, and ran on his own. Founded August 2023. The hosted product was shut down in December 2026 so he could focus on Finnear. He open-sourced it under MIT in November 2026: github.com/igoramidzic/kualia-oss.

Traction, plainly: it was small. At its peak it had roughly 60 paying subscribers and somewhere between $250 and $300 in monthly recurring revenue. It was a real paid product with real users, not a business that took off.

Why he built it: he was a paying YNAB user who liked the envelope method and wanted his own take on it.

What it did
- Envelope budgeting: assign money to envelopes, spend from them, move money when plans change.
- Accounts across banking, credit, investment, and loans; manual and automatic transactions; split transactions and transfers.
- Plaid bank connections in the US and Canada.
- Category targets, recurring transactions with reminders, and credit card handling that keeps the budget honest.
- Real-time sync between web and iOS, home-screen widgets, and push notifications for upcoming bills.

Stack
- First version: Flutter and Supabase (PostgreSQL).
- Then rebuilt from scratch with AI coding agents: SwiftUI for iPhone, Angular for the web (not React), and Convex behind both. He never wrote the SwiftUI by hand. The open-source version is this rebuild.

AI features he built
- A remote MCP server with 35 tools for budgets, transactions, categories, reports, and accounts, over JSON-RPC, with OAuth scopes separating read access from writes, covered by tests.
- With the user's approval, an assistant could also move money between envelopes or import transactions from a CSV.
- An in-app AI assistant sharing one tool registry with the MCP server, with per-step model usage and cost tracked in PostHog.

What he owned: everything. Product decisions, design, frontend, mobile, backend, data modeling, subscriptions, analytics, A/B testing, and support.

More on the site: /kualia
`.trim(),
  },
  {
    id: 'foundations-it',
    title: 'Foundations IT (2018 to 2022)',
    summary: 'First full-time job: e-commerce platform work in Angular and .NET, then leading a team of 5+ developers.',
    body: `
Role: Software Developer, then Team Lead, at Foundations IT in Tampa. October 2018 to July 2022, with a six-month break at Vanguard in 2021 (he left in January 2021 and returned that July as team lead).

What he built
- An e-commerce platform in Angular and .NET, with some Node.js: a customizable website builder, the shopping cart, an onboarding flow, and internal operational tooling.

Leading the team
- Led 5+ developers: assigned work, reviewed code, mentored junior developers, and onboarded new engineers.
- Wrote development standards, improved the team's task workflow, and built Postman API scripts to speed up testing.

This is his main people-leadership experience. At KeyBank he later took a lead role on the account opening frontend, but his title there has been senior engineer.

More on the site: /foundations-it
`.trim(),
  },
  {
    id: 'vanguard',
    title: 'Vanguard (2021)',
    summary: 'A six-month stint building observability dashboards with Splunk and Honeycomb.',
    body: `
Role: Software Developer at Vanguard, January to July 2021 (remote).

- Built Splunk dashboards to show how a modernization effort was going.
- Added Honeycomb logging instrumentation across several projects to make errors easier to track.
- Earned the AWS Cloud Practitioner certification during this time. Whether it is still active has not been confirmed, so do not present it as current.

It was a short stint. He went back to Foundations IT afterward to lead a team.

More on the site: /vanguard
`.trim(),
  },
  {
    id: 'early-roles',
    title: 'Early roles and internships (2016 to 2017)',
    summary: 'Two short early roles: Diamond Media Solutions and a Freenters internship.',
    body: `
Diamond Media Solutions, Digital Specialist, June to September 2017
- Built registration and login forms with validation for a proprietary CRM, using Angular and Node.js.
- Added a Slack webhook so the team could talk to clients through the CRM's contact form.
- Built HTML emails and set up email campaigns.

Freenters, Software Developer Intern, Spring 2016
- Built login flows for users and advertisers with Angular and Node.js.
- Built a user profile page with CRUD forms and made pages more readable and mobile-friendly.
`.trim(),
  },
  {
    id: 'skills',
    title: 'Skills and where each was used',
    summary: 'Languages, frameworks, and tools, with where he actually used them and how deep the experience is.',
    body: `
Strongest
- TypeScript and JavaScript: every role and project since 2016.
- Angular: the longest track record. Foundations IT, the KeyBank account opening platform (2022 onward), and Kualia's web app.
- React: the KeyBank internal AI platform (he owns the whole app) and Finnear (React 19).
- Product frontend work: complex forms, navigation, data-heavy views, dashboards, responsive UI.

Solid
- Node.js and Express: KeyBank's AI platform backend, plus earlier projects.
- Convex: Finnear and the later version of Kualia.
- PostgreSQL and Supabase: Kualia's first backend, including data modeling and query tuning; Postgres for sessions on KeyBank's AI platform.
- Plaid: account and transaction sync in both Kualia and Finnear.
- MCP servers and AI agent tooling: built two remote MCP servers (Kualia with 35 tools, Finnear with 50+), an in-app assistant, and KeyBank's agent platform.
- Testing and CI: Jasmine and Karma at KeyBank; Vitest and GitHub Actions on Finnear.

Used, but less depth
- .NET, C#, and Entity Framework: Foundations IT (2018 to 2022), not since.
- Flutter: Kualia's first iOS app. SwiftUI: the rebuild, written by AI agents under his direction.
- Splunk and Honeycomb: six months at Vanguard.
- Cloudflare Workers, Astro, Tailwind, Clerk, PostHog: side projects.

Coursework only, not professional
- Java, C, C++, Python.

Not shown anywhere in his background
- GraphQL, Kubernetes or heavy infrastructure work, native Android, machine learning model training, and very large-scale distributed systems. If a visitor asks about these, say the record does not show them.
`.trim(),
  },
  {
    id: 'ai-workflow',
    title: 'How he works with AI agents',
    summary: 'His agent-driven way of building software, in his own words, and what it means for an employer.',
    body: `
Igor's position, stated publicly on this site: AI agents write all of his code.

- He decides what should exist, gives the agents the right context, reviews their work, and steers when they go off course.
- The shift was gradual, starting in early 2025. He used Claude Code for about a year and has also used Codex, which he talks to by voice through Wispr Flow.
- He has shipped production apps in React and SwiftUI without writing either by hand.
- He says he now thinks less about syntax and more about features, systems, and architecture, and estimates he is roughly 10x faster. That figure is his own estimate, not a measurement.
- He runs several agents in parallel and manages them by hand. He places himself around level 6 or 7 on Steve Yegge's scale for AI-assisted development.
- What he believes still matters: programming fundamentals, how frontend frameworks actually work, and backend system design, because that is what lets him review and direct the output.

What this means for an employer, both ways
- For teams that work this way, he has two years of daily practice directing agents and has shipped whole products with it.
- For teams that expect engineers to hand-write most code, or for interviews built around live coding without AI tools, this is a real difference worth asking him about directly. He spent years writing Angular, TypeScript, and .NET by hand before the shift.
`.trim(),
  },
  {
    id: 'education',
    title: 'Education and certifications',
    summary: 'Degree, GPA, coursework, and the AWS certification.',
    body: `
- B.S. in Computer Science, University of South Florida, Tampa. Graduated Fall 2020 with a 3.5 GPA.
- Coursework included data structures, analysis of algorithms, object-oriented programming, computer architecture, logic design, robotics, and software engineering.
- AWS Cloud Practitioner, earned in 2021 at Vanguard. Its current status has not been confirmed.
- No graduate degree.

More on the site: /usf
`.trim(),
  },
  {
    id: 'older-projects',
    title: 'Older personal projects',
    summary: 'Student-era projects: a paper-trading app, an e-commerce site, and a Spotify-based music player.',
    body: `
These are from his student years and are mostly useful as history.

- Paper-trading stock app: add fake money, buy and sell stocks, see quotes. Angular, Node.js, Express, MongoDB, and the IEX Cloud API.
- E-commerce site: browse and shop items, with full CRUD. Angular and Firebase.
- Music player: a web player on Spotify's API that could control playback on other devices, with favorites, recents, and recommendations. Angular and Node.js.
`.trim(),
  },
  {
    id: 'logistics',
    title: 'Working arrangements',
    summary: 'Location, remote and in-office openness, relocation, and work authorization.',
    body: `
- Based in Tampa, Florida. His current job is fully remote.
- Open to remote, hybrid, and in-office roles, and open to relocating for the right one.
- Authorized to work in the United States and does not need visa sponsorship.
- Works in English.

Not covered here: salary expectations, start dates, and notice period. Those are for Igor to discuss directly, except a salary target he has shared for a specific application, which the note about that company's page gives.
`.trim(),
  },
  {
    id: 'honest-assessment',
    title: 'Honest assessment: strengths and gaps',
    summary: 'A plain read on where he is strong and where the record is thin. Read this for "weaknesses", "concerns", or fit questions.',
    body: `
Where the record is strong
- Shipping product frontends end to end, in regulated banking (KeyBank, 1,500+ bankers) and in his own consumer products.
- Owning a whole product alone: he took Kualia from nothing to paying subscribers across web, iOS, backend, and billing, and is doing it again with Finnear.
- Fintech domain knowledge: account opening, Plaid, transactions, reconciliation, budgeting, loans, and retirement math.
- Building for AI agents: two MCP servers, an in-app assistant, and an internal agent platform at a bank.
- Working with agents as his main way of building, with shipped products to show for it.

Where the record is thin, or a hiring manager might push
- Scale: his own products are small. Kualia peaked around 60 paying subscribers and $250 to $300 a month; Finnear has no users yet. His widest reach is KeyBank's internal software, used by 1,500+ bankers, not a consumer product with millions of users.
- No big-tech or high-growth-startup experience. His employers have been KeyBank, Foundations IT, and six months at Vanguard.
- React at work is recent. Most of his professional frontend years were Angular; React is the current KeyBank platform and his side projects.
- He no longer hand-writes code. Teams or interview loops that require it should raise that with him.
- Leadership: he led a team of 5+ developers at Foundations IT and later took a lead role on KeyBank's account opening frontend. He has not held a staff-level or engineering-manager title, and his current work is as an individual contributor.
- Backend and infrastructure depth is practical, not specialist: Node, Express, Postgres, Convex, serverless. Nothing in the record shows distributed systems at scale, Kubernetes, or on-call ownership of large services.
- Kualia was shut down. It did not grow into a business, and he chose to start over with Finnear.

Use this section to answer honestly, not to talk him down. Give the strength or the gap that the question is actually about, with the evidence.
`.trim(),
  },
];

export const SECTION_IDS = SECTIONS.map((section) => section.id);

export function findSection(id: string): KnowledgeSection | undefined {
  return SECTIONS.find((section) => section.id === id);
}
