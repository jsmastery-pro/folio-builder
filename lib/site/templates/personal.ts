import type { Site } from "../types";

import { photo } from "./photos";

/**
 * Personal site: an architect's portfolio, where the work does the talking. A
 * huge name, then the projects as big photos in an uneven grid, a portrait with
 * the story, how a project runs, and the email address as the last big thing on
 * the page. The architect is made up; the photos are free Unsplash photos,
 * linked directly.
 */

const WRAP = "mx-auto max-w-7xl px-6 md:px-10";
const H2 = "text-4xl font-semibold leading-none tracking-[-0.03em] md:text-6xl";

const intro = `
<header class="${WRAP} pt-6">
  <nav class="flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-b border-line pb-5 text-sm">
    <a href="#intro" class="font-semibold no-underline">Noor Haddad Studio</a>
    <div class="flex flex-wrap gap-x-6 gap-y-2 text-muted md:gap-x-8">
      <a href="#work" class="no-underline hover:text-fg">Work</a>
      <a href="#about" class="no-underline hover:text-fg">About</a>
      <a href="#practice" class="no-underline hover:text-fg">Practice</a>
      <a href="#contact" class="no-underline hover:text-fg">Contact</a>
    </div>
  </nav>
  <h1 class="mt-16 text-[clamp(3.6rem,13.5vw,12rem)] font-semibold leading-[0.84] tracking-[-0.055em] md:mt-24">Noor Haddad</h1>
  <div class="mt-12 grid gap-10 pb-6 md:mt-16 md:grid-cols-[1fr_2.2fr] md:gap-12">
    <div class="flex flex-col justify-between gap-8">
      <p class="max-w-xs text-xl leading-snug">Architect in Lisbon. I design small houses, studios and careful renovations, mostly in lime render and local stone.</p>
      <p class="flex items-center gap-3 text-sm text-muted"><span class="size-2 rounded-full bg-accent"></span>Taking on two new projects for 2027</p>
    </div>
    <div class="aspect-[4/3] overflow-hidden bg-surface md:aspect-[16/10]">${photo("photo-1763046289892-857b83dc070f", "A white house with an outdoor stair under a blue sky", { width: 2000, height: 1250, eager: true })}</div>
  </div>
</header>`;

const projects = [
  {
    name: "Casa do Pátio",
    note: "A family house around a courtyard, Comporta, 2025",
    id: "photo-1622396481322-3b83d186701b",
    alt: "White volumes of a house stepping back against the sky",
    span: "md:col-span-7",
    shape: "aspect-[4/5]",
  },
  {
    name: "Atelier Rosa",
    note: "A ceramics studio in an old warehouse, Lisbon, 2024",
    id: "photo-1765776035390-e9f3d5080cb3",
    alt: "A curved white wall lit from above",
    span: "md:col-span-5 md:mt-40",
    shape: "aspect-[4/5]",
  },
  {
    name: "Rua Nova",
    note: "Renovation of a 1940s townhouse, Porto, 2023",
    id: "photo-1785997258233-8feb3adf7340",
    alt: "A wall of tall stone panels in soft light",
    span: "md:col-span-5",
    shape: "aspect-[4/5]",
  },
  {
    name: "Galeria Norte",
    note: "Entrance and stair for a small gallery, Lisbon, 2022",
    id: "photo-1520529890308-f503006340b4",
    alt: "A white stair rising along a white wall",
    span: "md:col-span-7 md:mt-24",
    shape: "aspect-[4/3]",
  },
];

const work = `
<section class="${WRAP} py-24 md:py-36">
  <div class="flex flex-wrap items-end justify-between gap-6">
    <h2 class="${H2}">Selected work</h2>
    <p class="max-w-sm leading-relaxed text-muted">Four of the 23 houses, studios and renovations built since the studio opened in 2017.</p>
  </div>
  <div class="mt-14 grid gap-x-8 gap-y-16 md:mt-20 md:grid-cols-12">${projects
    .map(
      (p) => `
    <article class="${p.span}">
      <div class="${p.shape} overflow-hidden bg-surface">${photo(p.id, p.alt, { width: 1400 })}</div>
      <h3 class="mt-5 text-2xl font-semibold tracking-tight">${p.name}</h3>
      <p class="mt-1 text-muted">${p.note}</p>
    </article>`,
    )
    .join("")}
  </div>
</section>`;

const recognition = [
  ["2025", "Shortlisted, Portuguese House of the Year"],
  ["2024", "Atelier Rosa shown at Lisbon Design Week"],
  ["2022", "Young Architects Prize, Lisbon"],
];

const about = `
<section class="bg-surface">
  <div class="${WRAP} grid gap-14 py-24 md:grid-cols-[1fr_1.3fr] md:items-center md:gap-24 md:py-32">
    <div class="aspect-[4/5] overflow-hidden bg-bg">${photo("photo-1667053508464-eb11b394df83", "Portrait of Noor Haddad", { width: 1000, height: 1250 })}</div>
    <div>
      <h2 class="${H2}">About</h2>
      <p class="mt-8 text-2xl leading-snug tracking-tight">I grew up between Beirut and Lisbon, trained at the University of Porto and spent eight years in a large Lisbon practice before opening my own studio in 2017.</p>
      <p class="mt-6 max-w-lg text-lg leading-relaxed text-muted">The studio is me and two architects. We take on a few projects a year, so I can be on site every week and answer the phone when the builder calls.</p>
      <ul class="mt-12 border-t border-line">${recognition
        .map(
          ([year, text]) => `
        <li class="grid grid-cols-[4.5rem_1fr] gap-4 border-b border-line py-4"><span class="text-muted">${year}</span><span>${text}</span></li>`,
        )
        .join("")}
      </ul>
    </div>
  </div>
</section>`;

const stages = [
  ["A first visit", "We walk the site together and talk about how you live, what you have to spend and when you’d like to move in. No charge."],
  ["Design", "Sketches and a model in about six weeks, then the drawings for the permit. You see every change before it’s made."],
  ["On site", "I visit every week while it’s built, check the work and keep the budget honest, until the last coat of paint."],
];

const practice = `
<section class="${WRAP} py-24 md:py-36">
  <div class="max-w-2xl">
    <h2 class="${H2}">How a project runs</h2>
    <p class="mt-6 text-lg leading-relaxed text-muted">Most houses take a year and a half from the first visit to the keys. Here is what happens along the way.</p>
  </div>
  <ol class="mt-14 grid gap-12 md:mt-20 md:grid-cols-3 md:gap-10">${stages
    .map(
      ([title, text], i) => `
    <li class="border-t-2 border-fg pt-6">
      <p class="text-sm text-muted">Stage ${i + 1}</p>
      <h3 class="mt-3 text-2xl font-semibold tracking-tight">${title}</h3>
      <p class="mt-3 leading-relaxed text-muted">${text}</p>
    </li>`,
    )
    .join("")}
  </ol>
</section>`;

const contact = `
<section class="bg-fg text-bg">
  <div class="${WRAP} py-24 md:py-36">
    <p class="text-lg text-bg/70">Building or renovating? Tell me about it.</p>
    <a href="mailto:noor@example.com" class="mt-6 block break-words text-[clamp(2.4rem,9vw,8rem)] font-display font-semibold leading-[0.95] tracking-[-0.045em] underline-offset-8 no-underline hover:underline">noor@example.com</a>
    <div class="mt-16 flex flex-wrap justify-between gap-6 border-t border-bg/20 pt-8 text-sm text-bg/70">
      <p>Rua da Rosa 112, 1200-385 Lisbon</p>
      <div class="flex gap-6">
        <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" class="no-underline hover:text-bg">Instagram</a>
        <a href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" class="no-underline hover:text-bg">LinkedIn</a>
      </div>
      <p>© 2026 Noor Haddad Studio</p>
    </div>
  </div>
</section>`;

export const PERSONAL_SITE: Site = {
  page: {
    name: "Noor Haddad",
    slug: "noor-haddad",
    shareTitle: "Noor Haddad, architect in Lisbon",
    shareDescription: "Small houses, studios and careful renovations in Portugal, designed and built with care.",
  },
  theme: {
    colors: { accent: "#2847d6", bg: "#f0f0ed", surface: "#e5e5e1", fg: "#141516", muted: "#6a6d70", line: "#d0d1cd" },
    fonts: { display: "Familjen Grotesk", body: "Instrument Sans" },
    corners: "sharp",
    mode: "light",
  },
  sections: [
    { id: "psintro01", name: "Intro", hidden: false, html: intro },
    { id: "pswork001", name: "Work", hidden: false, html: work },
    { id: "psabout01", name: "About", hidden: false, html: about },
    { id: "pspract01", name: "Practice", hidden: false, html: practice },
    { id: "pscontact1", name: "Contact", hidden: false, html: contact },
  ],
};
