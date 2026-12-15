import type { Site } from "./types";

/**
 * A hand-written portfolio for the dev page and tests: a frontend engineer in
 * Lisbon, like the landing page's example prompt. Uses only theme classes
 * (bg-accent, text-fg, text-muted, border-line, font-display) so the Look tab
 * can restyle it.
 */

const github =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.56 9.56 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>';

const linkedin =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>';

const arrow =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

const projects = [
  {
    title: "Checkout, rebuilt",
    text: "Moved Northwind's checkout to server components and streaming. Load time went from 4.1s to 1.9s, and conversion rose 6%.",
    tags: ["Next.js", "Performance", "A/B tests"],
    stat: "−54%",
    statLabel: "load time",
  },
  {
    title: "Tide design system",
    text: "60 accessible components used by six product teams. Tokens, docs and a visual regression suite that runs on every pull request.",
    tags: ["React", "Design tokens", "Storybook"],
    stat: "6",
    statLabel: "teams on it",
  },
  {
    title: "Lisbon Transit Live",
    text: "Real-time tram and metro arrivals on one screen. Built over a weekend, still used every day by a few thousand people.",
    tags: ["Side project", "Maps", "PWA"],
    stat: "3k",
    statLabel: "daily users",
  },
];

const projectCards = projects
  .map(
    (p) => `
    <article class="flex flex-col rounded-2xl border border-line bg-surface p-5">
      <div class="flex aspect-[16/10] flex-col justify-end rounded-xl bg-accent/12 p-5">
        <span class="font-display text-4xl leading-none tracking-tight text-accent md:text-5xl">${p.stat}</span>
        <span class="mt-1 text-sm text-muted">${p.statLabel}</span>
      </div>
      <h3 class="mt-5 text-xl tracking-tight">${p.title}</h3>
      <p class="mt-2 text-[15px] leading-relaxed text-muted">${p.text}</p>
      <ul class="mt-auto flex flex-wrap gap-2 pt-5">${p.tags
        .map((t) => `<li class="rounded-full bg-bg px-3 py-1 text-xs text-muted">${t}</li>`)
        .join("")}</ul>
    </article>`,
  )
  .join("");

const jobs = [
  { company: "Northwind", role: "Lead frontend engineer", dates: "2024 – now" },
  { company: "Halcyon Labs", role: "Frontend engineer", dates: "2021 – 2024" },
  { company: "Freelance", role: "Web developer", dates: "2019 – 2021" },
];

const jobRows = jobs
  .map(
    (j) => `
      <li class="grid gap-1 border-t border-line py-5 sm:grid-cols-[1fr_1fr_auto] sm:items-baseline sm:gap-6">
        <span class="text-lg font-medium">${j.company}</span>
        <span class="text-muted">${j.role}</span>
        <span class="text-sm text-muted tabular-nums">${j.dates}</span>
      </li>`,
  )
  .join("");

export const SAMPLE_SITE: Site = {
  page: {
    name: "Ana Costa",
    slug: "ana-costa",
    shareTitle: "Ana Costa, frontend engineer in Lisbon",
    shareDescription: "React and design systems. I make big products feel fast.",
  },
  theme: {
    colors: {
      accent: "#f2542d",
      bg: "#fbfaf7",
      surface: "#f1efe9",
      fg: "#141412",
      muted: "#6e6c66",
      line: "#e6e3dc",
    },
    fonts: { display: "Fraunces", body: "Inter" },
    corners: "soft",
    mode: "light",
  },
  sections: [
    {
      id: "intro0001",
      name: "Intro",
      hidden: false,
      html: `
<header class="mx-auto max-w-5xl px-6 pt-7 pb-20 md:pb-28">
  <nav class="flex items-center justify-between text-sm">
    <a href="#intro" class="font-display text-lg tracking-tight no-underline">Ana Costa</a>
    <div class="hidden gap-7 text-muted sm:flex">
      <a href="#work" class="no-underline hover:text-fg">Work</a>
      <a href="#experience" class="no-underline hover:text-fg">Experience</a>
      <a href="#contact" class="no-underline hover:text-fg">Contact</a>
    </div>
  </nav>
  <p class="mt-16 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted md:mt-24">
    <span class="size-2 rounded-full bg-accent"></span> Open to new roles · Lisbon
  </p>
  <h1 class="mt-6 max-w-3xl text-5xl leading-[1.04] tracking-tight md:text-7xl">
    Frontend engineer who makes big products feel <em class="text-accent">fast.</em>
  </h1>
  <p class="mt-6 max-w-xl text-lg leading-relaxed text-muted">
    Five years of React and design systems. Most recently I rebuilt Northwind's checkout and cut its load time in half.
  </p>
  <div class="mt-9 flex flex-wrap gap-3">
    <a href="mailto:ana@example.com" class="rounded-full bg-fg px-5 py-3 text-sm font-semibold text-bg no-underline">Get in touch</a>
    <a href="#work" class="rounded-full border border-line px-5 py-3 text-sm font-semibold no-underline hover:bg-surface">See my work</a>
  </div>
</header>`,
    },
    {
      id: "numbers001",
      name: "Highlights",
      hidden: false,
      html: `
<section class="mx-auto max-w-5xl px-6">
  <dl class="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
    <div class="bg-bg p-6"><dt class="text-sm text-muted">Shipping React in production</dt><dd class="mt-2 font-display text-4xl tracking-tight">5 years</dd></div>
    <div class="bg-bg p-6"><dt class="text-sm text-muted">Teams on my design system</dt><dd class="mt-2 font-display text-4xl tracking-tight">6</dd></div>
    <div class="bg-bg p-6"><dt class="text-sm text-muted">Faster checkout</dt><dd class="mt-2 font-display text-4xl tracking-tight">2.2×</dd></div>
  </dl>
</section>`,
    },
    {
      id: "work00001",
      name: "Work",
      hidden: false,
      html: `
<section class="mx-auto max-w-5xl px-6 pt-24 md:pt-32">
  <div class="flex items-end justify-between gap-6">
    <h2 class="text-3xl tracking-tight md:text-4xl">Selected work</h2>
    <a href="https://github.com/example" target="_blank" class="hidden items-center gap-1.5 text-sm text-muted no-underline hover:text-fg sm:inline-flex">More on GitHub ${arrow}</a>
  </div>
  <div class="mt-10 grid gap-5 md:grid-cols-3">${projectCards}
  </div>
</section>`,
    },
    {
      id: "experience1",
      name: "Experience",
      hidden: false,
      html: `
<section class="mx-auto max-w-5xl px-6 pt-24 md:pt-32">
  <h2 class="text-3xl tracking-tight md:text-4xl">Experience</h2>
  <ul class="mt-8 border-b border-line">${jobRows}
  </ul>
</section>`,
    },
    {
      id: "skills0001",
      name: "Skills",
      hidden: false,
      html: `
<section class="mx-auto max-w-5xl px-6 pt-24 md:pt-32">
  <div class="grid gap-8 md:grid-cols-[1fr_2fr]">
    <h2 class="text-3xl tracking-tight md:text-4xl">What I work with</h2>
    <ul class="flex flex-wrap content-start gap-2">
      ${["React", "TypeScript", "Next.js", "Design systems", "Accessibility", "Web performance", "Testing", "Figma", "Node.js", "GraphQL"]
        .map((s) => `<li class="rounded-full border border-line px-4 py-2 text-sm">${s}</li>`)
        .join("\n      ")}
    </ul>
  </div>
</section>`,
    },
    {
      id: "contact001",
      name: "Contact",
      hidden: false,
      html: `
<section class="mx-auto max-w-5xl px-6 pt-24 pb-16 md:pt-32">
  <div class="rounded-3xl bg-accent px-7 py-12 text-on-accent md:px-14 md:py-16">
    <h2 class="max-w-2xl text-4xl leading-tight tracking-tight md:text-6xl">Let's build something fast.</h2>
    <p class="mt-4 max-w-lg text-lg opacity-85">I'm looking for a senior frontend role, in Lisbon or remote. I reply within a day.</p>
    <div class="mt-8 flex flex-wrap items-center gap-3">
      <a href="mailto:ana@example.com" class="rounded-full bg-on-accent px-5 py-3 text-sm font-semibold text-accent no-underline">ana@example.com</a>
      <a href="https://github.com/example" target="_blank" aria-label="GitHub" class="grid size-11 place-items-center rounded-full border border-on-accent/30 no-underline">${github}</a>
      <a href="https://www.linkedin.com/in/example" target="_blank" aria-label="LinkedIn" class="grid size-11 place-items-center rounded-full border border-on-accent/30 no-underline">${linkedin}</a>
    </div>
  </div>
  <p class="mt-10 text-center text-sm text-muted">© 2026 Ana Costa</p>
</section>`,
    },
  ],
};
