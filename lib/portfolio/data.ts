/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  PORTFOLIO CONTENT — this is the only file you need to edit.
 *
 *  Everything on /portfolio is rendered from the objects below. Replace the
 *  placeholders (name, email, socials, projects 2-3) with your own details.
 *  Nothing here is hard-coded into the components.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { LucideIcon } from 'lucide-react';
import { Github, Linkedin, Mail, Twitter } from 'lucide-react';

/* ─────────────────────────────────────────────────────────────────────────────
   PROFILE
   ───────────────────────────────────────────────────────────────────────────── */

export const profile = {
  /** ↓ Replace with your name */
  name: 'Your Name',
  /** Short monogram for the nav + footer */
  monogram: 'YN',
  /** Your title, used in the eyebrow and page metadata */
  role: 'Full-Stack Product Engineer',
  location: 'Remote · Working worldwide',
  /** Keep this true only while you are actually open to work */
  available: true,
  availabilityLabel: 'Open to new work',
  /** The one line that does the heavy lifting */
  headline: 'I design and ship software that feels inevitable.',
  subhead:
    'Full-stack engineer focused on product surfaces people actually use — multi-tenant SaaS, real-time dashboards, and design systems built to survive contact with real users.',
  /** ↓ Replace */
  email: 'hello@yourname.com',
  resumeUrl: '/resume.pdf',
  /** Hero side panel — what you are working on right now */
  currently: [
    { label: 'Building', value: 'Dormify — a housing operations platform' },
    { label: 'Deep in', value: 'Next.js App Router, PostgreSQL, type-safe APIs' },
    { label: 'Reading', value: 'Designing Data-Intensive Applications' },
  ],
} as const;

export const stats = [
  { value: '5+', label: 'Years shipping' },
  { value: '23k', label: 'Lines in production' },
  { value: '18', label: 'APIs designed' },
  { value: '99.9%', label: 'Uptime target' },
] as const;

/* ─────────────────────────────────────────────────────────────────────────────
   SOCIAL LINKS
   ───────────────────────────────────────────────────────────────────────────── */

export type Social = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shown in the contact section */
  handle: string;
};

export const socials: Social[] = [
  { label: 'GitHub', href: 'https://github.com/', icon: Github, handle: '@yourhandle' },
  { label: 'LinkedIn', href: 'https://linkedin.com/in/', icon: Linkedin, handle: '/in/yourhandle' },
  { label: 'Email', href: 'mailto:hello@yourname.com', icon: Mail, handle: 'hello@yourname.com' },
  { label: 'X', href: 'https://x.com/', icon: Twitter, handle: '@yourhandle' },
];

/* ─────────────────────────────────────────────────────────────────────────────
   TECH STACK — grouped, rendered as a marquee + a grouped grid
   ───────────────────────────────────────────────────────────────────────────── */

export const stackGroups = [
  {
    title: 'Frontend',
    items: ['React 19', 'Next.js 16', 'TypeScript', 'Tailwind CSS v4', 'Framer Motion', 'Radix UI'],
  },
  {
    title: 'Backend',
    items: ['Node.js', 'Route Handlers', 'PostgreSQL', 'Supabase', 'Row-Level Security', 'Zod'],
  },
  {
    title: 'Platform',
    items: ['Vercel', 'Git', 'CI/CD', 'Edge Middleware', 'Auth / RBAC', 'Observability'],
  },
  {
    title: 'Craft',
    items: ['Design systems', 'Interaction design', 'Accessibility', 'Performance', 'Technical writing'],
  },
] as const;

/** Flattened list for the scrolling marquee */
export const marqueeStack = [
  'TypeScript',
  'React 19',
  'Next.js 16',
  'PostgreSQL',
  'Supabase',
  'Tailwind CSS',
  'Node.js',
  'Framer Motion',
  'Zod',
  'Radix UI',
  'Vercel',
  'Row-Level Security',
] as const;

/* ─────────────────────────────────────────────────────────────────────────────
   PROJECTS
   `featured: true` renders the large case-study card. Keep 1–2 featured.
   ───────────────────────────────────────────────────────────────────────────── */

export type Project = {
  slug: string;
  name: string;
  tagline: string;
  year: string;
  role: string;
  category: string;
  featured?: boolean;
  /** Short paragraph shown on the card */
  summary: string;
  /** Optional real screenshot in /public — omit to use the generated visual */
  cover?: string;
  /** Two-digit index shown on the card */
  index: string;
  stack: string[];
  metrics: { value: string; label: string }[];
  links?: { label: string; href: string }[];
  caseStudy: {
    context: string;
    problem: string;
    approach: string[];
    outcome: string;
    highlights: string[];
  };
};

export const projects: Project[] = [
  {
    slug: 'dormify',
    name: 'Dormify',
    tagline: 'The operating system for student housing',
    year: '2025 — 2026',
    role: 'Sole engineer · Product, design & build',
    category: 'Multi-tenant SaaS',
    featured: true,
    index: '01',
    cover: '/dashboard-overview.jpg',
    summary:
      'A multi-tenant platform that runs the whole of campus living — housing, dining, laundry, maintenance and revenue — across four role-scoped dashboards and three subscription tiers.',
    stack: ['Next.js 16', 'TypeScript', 'Supabase', 'PostgreSQL', 'Tailwind v4', 'Radix UI', 'Recharts'],
    metrics: [
      { value: '58', label: 'Screens shipped' },
      { value: '18', label: 'API endpoints' },
      { value: '4', label: 'Role dashboards' },
      { value: '23k', label: 'Lines of code' },
    ],
    links: [
      { label: 'Live product', href: '/' },
      { label: 'Source', href: 'https://github.com/' },
    ],
    caseStudy: {
      context:
        'Rental housing operators run on spreadsheets, group chats and three disconnected tools. A single missed maintenance ticket or an unreconciled meal plan turns into a resident complaint within a day.',
      problem:
        'Build one system that a property owner, a head chef, a facilities lead and a resident can all use — without a shared model of permissions, billing and occupancy quietly collapsing under the weight of four different audiences.',
      approach: [
        'Modelled tenancy around subscription tier first: Normal, Pro and Premium each unlock a genuinely different product surface, not just a feature flag. Tier resolution lives in middleware so no page or route handler can drift out of policy.',
        'Scoped every dashboard by role — resident, staff, chef, tenant, owner — and enforced access at both the route handler and the database layer with row-level security, so the UI is a convenience and never the guard.',
        'Designed a 40-primitive component library on Radix + Tailwind tokens before writing product screens, which is why 58 pages share one visual and behavioural grammar.',
        'Built the finance and report surfaces on real aggregation queries rather than client-side maths, then wired Recharts to the same endpoints so charts and tables can never disagree.',
      ],
      outcome:
        'A single deployable product spanning marketing site, auth, four dashboards and a type-safe API — with a design system that made the last twenty screens take a fraction of the time of the first five.',
      highlights: [
        'Type-safe end-to-end: shared Zod contracts between forms and route handlers',
        'Row-level security on every tenant-scoped table',
        'Tier-aware routing in edge middleware',
        'Accessible Radix primitives throughout, keyboard-navigable by default',
      ],
    },
  },
  {
    slug: 'ledgerly',
    name: 'Ledgerly',
    tagline: 'Personal finance that explains itself',
    year: '2025',
    role: 'Design & build',
    category: 'Data product',
    index: '02',
    summary:
      'A personal finance dashboard that turns raw transaction exports into a clear monthly narrative — where the money went, why it changed, and what to do next.',
    /** ⚠️ PLACEHOLDER — replace with your own project */
    stack: ['Next.js', 'PostgreSQL', 'Drizzle', 'Recharts', 'Tailwind'],
    metrics: [
      { value: '<120ms', label: 'Query time' },
      { value: '12', label: 'Insight rules' },
      { value: '100%', label: 'Typed queries' },
    ],
    caseStudy: {
      context:
        'Existing budgeting apps show you a pie chart of last month and call it insight. They report; they never explain.',
      problem:
        'Automatically categorise messy CSV bank exports and surface the handful of changes that actually explain a month-over-month shift — without asking the user to label anything by hand.',
      approach: [
        'Built a deterministic categorisation pipeline with a rules engine and a merchant-alias table, so classification is explainable and re-runnable rather than a black box.',
        'Computed month-over-month deltas server-side and ranked them by absolute impact, so the UI shows the three changes that matter instead of sixty rows.',
        'Streamed the dashboard with React Server Components to keep the interactive surface small.',
      ],
      outcome:
        'A dashboard that answers "why was this month different?" in one screen, with every number traceable back to the transactions behind it.',
      highlights: ['Explainable categorisation', 'Impact-ranked deltas', 'Streaming server components'],
    },
  },
  {
    slug: 'pulseboard',
    name: 'Pulseboard',
    tagline: 'Real-time ops, without the refresh',
    year: '2024',
    role: 'Frontend lead',
    category: 'Realtime tooling',
    index: '03',
    summary:
      'An operations console that streams live metrics and incident state to distributed teams, built around one rule: nobody should ever press refresh.',
    /** ⚠️ PLACEHOLDER — replace with your own project */
    stack: ['React', 'TypeScript', 'WebSockets', 'Zustand', 'Node.js'],
    metrics: [
      { value: '40ms', label: 'Median update' },
      { value: '1k+', label: 'Live clients' },
      { value: '0', label: 'Page reloads' },
    ],
    caseStudy: {
      context:
        'On-call engineers were watching three polling dashboards and still missing incidents because the data was always a minute stale.',
      problem:
        'Deliver live state to a thousand concurrent viewers without collapsing the browser under a stream of updates.',
      approach: [
        'Replaced polling with a single multiplexed WebSocket per client and a normalised store, so overlapping updates collapse instead of queuing.',
        'Batched renders on an animation frame and virtualised the long incident lists to keep the main thread free.',
        'Added a visible connection-health state so staleness is never silent.',
      ],
      outcome:
        'Sub-frame updates at a thousand concurrent clients, and an interface where the state of the system is legible in a single glance.',
      highlights: ['Multiplexed socket transport', 'Frame-batched rendering', 'Visible connection health'],
    },
  },
];

/* ─────────────────────────────────────────────────────────────────────────────
   EXPERIENCE
   ───────────────────────────────────────────────────────────────────────────── */

export type Role = {
  period: string;
  title: string;
  company: string;
  location: string;
  summary: string;
  points: string[];
};

export const experience: Role[] = [
  {
    period: '2025 — Present',
    title: 'Full-Stack Product Engineer',
    company: 'Independent',
    location: 'Remote',
    summary:
      'Designing and shipping end-to-end products for small operators — from schema and API design through to the last hover state.',
    points: [
      'Shipped Dormify, a multi-tenant housing platform, solo from first commit to launch',
      'Built a reusable design system that cut new-screen build time substantially',
      'Own the whole stack: data modelling, auth, API contracts, UI, deployment',
    ],
  },
  {
    period: '2023 — 2025',
    title: 'Frontend Engineer',
    company: 'Company Name',
    location: 'Hybrid',
    summary:
      'Owned the customer-facing surface of a B2B product, from component library through to performance budgets.',
    points: [
      'Rebuilt the component library on Radix primitives, removing years of accessibility debt',
      'Cut largest-contentful-paint on the main dashboard through server rendering and bundle work',
      'Partnered with design to ship a documented token system adopted across three teams',
    ],
  },
  {
    period: '2022 — 2023',
    title: 'Software Engineer',
    company: 'Company Name',
    location: 'On-site',
    summary:
      'Started on internal tooling and grew into owning customer-facing features end to end.',
    points: [
      'Replaced a spreadsheet-driven workflow with a proper internal dashboard',
      'Introduced typed API contracts and automated checks across the stack',
    ],
  },
];

/* ─────────────────────────────────────────────────────────────────────────────
   SECTION COPY
   ───────────────────────────────────────────────────────────────────────────── */

export const about = {
  eyebrow: 'About',
  title: 'Engineer first, product-minded always.',
  paragraphs: [
    'I care about the distance between an idea and something a person can actually click. Most of my work sits in that gap: modelling the data so the interface becomes obvious, then building the interface so the data becomes legible.',
    'I like systems that stay honest — one source of truth for permissions, one contract between the form and the handler, one component library instead of five competing buttons. The result is software that gets cheaper to change every month instead of more expensive.',
  ],
  principles: [
    { title: 'Type safety end to end', body: 'Contracts shared between client and server so whole classes of bug never compile.' },
    { title: 'Design as engineering', body: 'Tokens, primitives and motion that behave consistently at every scale.' },
    { title: 'Fast by default', body: 'Server rendering, minimal client JS, and a performance budget that is not aspirational.' },
    { title: 'Accessible, not audited', body: 'Keyboard paths and semantics built in from the first commit.' },
  ],
};

export const navItems = [
  { label: 'Work', href: '#work' },
  { label: 'About', href: '#about' },
  { label: 'Stack', href: '#stack' },
  { label: 'Experience', href: '#experience' },
];
