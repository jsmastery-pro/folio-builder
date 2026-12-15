import type { Site } from "../types";

import { photo } from "./photos";

/**
 * Product launch: a small coffee roastery's weekly release, led by its photos.
 * A full-bleed hero over the roaster, three coffees with tasting notes, how a
 * batch is made, a brew recipe, a subscription and an open day. The roastery is
 * made up; the photos are free Unsplash photos, linked directly.
 */

const WRAP = "mx-auto max-w-7xl px-6 md:px-10";
const SHOP = "https://example.com/shop";
const H2 = "text-4xl font-medium leading-[1.02] tracking-[-0.025em] md:text-6xl";

const intro = `
<header class="relative isolate flex min-h-[640px] flex-col overflow-hidden md:min-h-[860px]">
  ${photo("photo-1511537190424-bbbab87ac5eb", "A coffee roaster turning a fresh batch of beans", { width: 2000, eager: true, className: "absolute inset-0 -z-20 h-full w-full object-cover" })}
  <div class="absolute inset-0 -z-10 bg-linear-to-t from-bg via-bg/60 to-bg/30"></div>
  <nav class="${WRAP} flex w-full flex-wrap items-center justify-between gap-x-10 gap-y-4 py-6">
    <a href="#intro" class="font-display text-2xl font-semibold tracking-tight no-underline">Halden</a>
    <div class="order-last flex w-full flex-wrap gap-x-6 gap-y-2 text-sm text-fg/80 md:order-none md:w-auto md:gap-x-9">
      <a href="#coffees" class="no-underline hover:text-fg">Coffees</a>
      <a href="#process" class="no-underline hover:text-fg">How we roast</a>
      <a href="#brew" class="no-underline hover:text-fg">Brew guide</a>
      <a href="#subscribe" class="no-underline hover:text-fg">Subscribe</a>
    </div>
    <a href="${SHOP}" class="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent no-underline hover:bg-fg hover:text-bg">Order coffee</a>
  </nav>
  <div class="${WRAP} mt-auto w-full pb-14 pt-24 md:pb-20">
    <p class="text-sm text-fg/75 md:text-base">Roast No. 07, out on Thursday 3 December</p>
    <h1 class="mt-5 max-w-5xl text-5xl font-medium leading-[0.98] tracking-[-0.03em] sm:text-7xl md:text-8xl">Roasted on Thursday. In your cup by Saturday.</h1>
    <div class="mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
      <p class="max-w-md text-lg leading-relaxed text-fg/85">Halden is a two-person roastery in Oslo. We roast 12 kilos at a time, every Thursday, and ship it the same afternoon.</p>
      <div class="flex flex-wrap gap-3">
        <a href="#coffees" class="rounded-full bg-accent px-7 py-4 font-semibold text-on-accent no-underline hover:bg-fg hover:text-bg">See this week’s coffees</a>
        <a href="#process" class="rounded-full border border-fg/40 px-7 py-4 font-semibold no-underline hover:border-fg">How we roast</a>
      </div>
    </div>
  </div>
</header>`;

const coffees = [
  {
    name: "Huila",
    price: "€16",
    origin: "Colombia, washed, 250 g",
    notes: "Red apple, panela and a little cocoa. Our everyday filter coffee.",
    id: "photo-1562051036-e0eea191d42f",
    alt: "Roasted coffee beans in an open bag",
  },
  {
    name: "Sidama",
    price: "€18",
    origin: "Ethiopia, natural, 250 g",
    notes: "Blueberry, jasmine and honey. Best as a pour-over, a little cooler than you think.",
    id: "photo-1561986810-4f3ba2f46ceb",
    alt: "Fresh beans turning in the roaster’s cooling tray",
  },
  {
    name: "Night Shift",
    price: "€15",
    origin: "Espresso blend, 250 g",
    notes: "Dark chocolate, hazelnut and molasses. Sweet with milk, steady without.",
    id: "photo-1717380047369-30d9b9ce95e5",
    alt: "A latte with leaf latte art on a bed of coffee beans",
  },
];

const coffeesSection = `
<section class="${WRAP} py-24 md:py-32">
  <div class="grid gap-6 md:grid-cols-2 md:items-end">
    <h2 class="${H2}">This week’s roast</h2>
    <p class="max-w-md text-lg leading-relaxed text-muted md:justify-self-end">Three coffees, roasted in batches of 12 kilos. When a batch is gone, the next one is a week away.</p>
  </div>
  <div class="mt-14 grid gap-14 md:mt-20 md:grid-cols-3 md:gap-8">${coffees
    .map(
      (c) => `
    <article>
      <div class="aspect-[4/5] overflow-hidden rounded-2xl bg-surface">${photo(c.id, c.alt, { width: 900, height: 1125 })}</div>
      <div class="mt-6 flex items-baseline justify-between gap-4">
        <h3 class="text-3xl font-medium tracking-tight">${c.name}</h3>
        <p class="font-display text-2xl">${c.price}</p>
      </div>
      <p class="mt-1 text-sm text-muted">${c.origin}</p>
      <p class="mt-4 leading-relaxed">${c.notes}</p>
      <a href="${SHOP}" class="mt-6 inline-block rounded-full border border-fg/30 px-5 py-2.5 text-sm font-semibold no-underline hover:border-accent hover:text-accent">Order ${c.name}</a>
    </article>`,
    )
    .join("")}
  </div>
</section>`;

const steps = [
  ["We buy from four farms", "The same four, every year, at a price agreed before the harvest. We’ve visited all of them."],
  ["We roast on Thursdays", "Twelve kilos at a time on a 1962 Probat, by ear as much as by numbers."],
  ["It rests, then it ships", "Two days to settle, then it leaves Oslo in a paper bag you can compost."],
];

const process = `
<section class="bg-surface">
  <div class="${WRAP} grid gap-14 py-24 md:grid-cols-2 md:items-center md:gap-20 md:py-32">
    <div class="aspect-[4/5] overflow-hidden rounded-2xl">${photo("photo-1537130508299-46ab547b4be3", "Roasted beans pouring out of the roaster drum", { width: 1200, height: 1500 })}</div>
    <div>
      <h2 class="${H2}">Small batches, roasted by ear</h2>
      <p class="mt-6 max-w-md text-lg leading-relaxed text-muted">You can hear a roast change before you can see it. The first crack is when the work starts.</p>
      <ol class="mt-12 space-y-8">${steps
        .map(
          ([title, text], i) => `
        <li class="grid grid-cols-[3rem_1fr] gap-4 border-t border-line pt-6">
          <span class="font-display text-3xl text-accent">${i + 1}</span>
          <div><h3 class="text-xl font-semibold">${title}</h3><p class="mt-2 leading-relaxed text-muted">${text}</p></div>
        </li>`,
        )
        .join("")}
      </ol>
    </div>
  </div>
</section>`;

const recipe = [
  ["Coffee", "15 g, medium-fine"],
  ["Water", "250 g at 94 °C"],
  ["Bloom", "40 seconds"],
  ["Total time", "About 3 minutes"],
];

const brew = `
<section class="${WRAP} py-24 md:py-32">
  <div class="grid gap-14 md:grid-cols-[1fr_1.15fr] md:items-center md:gap-20">
    <div class="md:order-2">
      <div class="aspect-[5/4] overflow-hidden rounded-2xl">${photo("photo-1759259639356-7c6e74eed1ec", "Water poured from a kettle over a pour-over brewer", { width: 1400, height: 1120 })}</div>
    </div>
    <div class="md:order-1">
      <h2 class="${H2}">How we brew it at the roastery</h2>
      <dl class="mt-10 divide-y divide-line border-y border-line">${recipe
        .map(
          ([k, v]) => `
        <div class="flex justify-between gap-6 py-4"><dt class="text-muted">${k}</dt><dd class="font-semibold">${v}</dd></div>`,
        )
        .join("")}
      </dl>
      <blockquote class="mt-10 font-display text-2xl leading-snug md:text-3xl">“Let it bloom, then pour slowly in small circles. And put your phone down.”</blockquote>
      <p class="mt-4 text-sm text-muted">Ingrid, who roasts every batch</p>
    </div>
  </div>
</section>`;

const plans = [
  ["Every two weeks", "€14", "a bag", "Our pick of the week, roasted for filter or espresso."],
  ["Every month", "€15", "a bag", "One coffee a month, chosen to surprise you a little."],
];

const subscribe = `
<section class="border-t border-line">
  <div class="${WRAP} py-24 md:py-32">
    <div class="max-w-2xl">
      <h2 class="${H2}">Never run out</h2>
      <p class="mt-6 text-lg leading-relaxed text-muted">A fresh bag on your doormat, roasted that week. Skip a delivery or stop any time.</p>
    </div>
    <div class="mt-14 grid gap-5 md:grid-cols-2">${plans
      .map(
        ([name, price, unit, text], i) => `
      <article class="flex flex-col rounded-2xl ${i ? "bg-accent text-on-accent" : "border border-line bg-surface"} p-8 md:p-10">
        <h3 class="text-2xl font-semibold">${name}</h3>
        <p class="mt-6 flex items-baseline gap-2"><span class="font-display text-6xl">${price}</span><span class="opacity-75">${unit}</span></p>
        <p class="mt-4 leading-relaxed opacity-80">${text}</p>
        <a href="${SHOP}" class="mt-10 block rounded-full ${i ? "bg-bg text-fg hover:bg-surface" : "border border-fg/40 hover:border-fg"} py-3.5 text-center font-semibold no-underline">Start a subscription</a>
      </article>`,
      )
      .join("")}
    </div>
  </div>
</section>`;

const visit = `
<section class="relative isolate overflow-hidden">
  ${photo("photo-1771736385651-c071580a9d78", "A cup of black coffee on a wooden table", { width: 2000, className: "absolute inset-0 -z-20 h-full w-full object-cover" })}
  <div class="absolute inset-0 -z-10 bg-bg/75"></div>
  <div class="${WRAP} grid gap-12 py-24 md:grid-cols-2 md:items-end md:py-36">
    <div>
      <h2 class="${H2}">Come by on a Saturday</h2>
      <p class="mt-6 max-w-md text-lg leading-relaxed text-fg/85">The roastery opens for tastings every Saturday from 10 to 14. Bring a friend, leave with a bag.</p>
      <div class="mt-10 flex flex-wrap gap-3">
        <a href="https://www.google.com/maps/search/?api=1&amp;query=Thorvald+Meyers+gate+41+Oslo" target="_blank" rel="noopener noreferrer" class="rounded-full bg-accent px-7 py-4 font-semibold text-on-accent no-underline hover:bg-fg hover:text-bg">Get directions</a>
        <a href="mailto:hello@example.com" class="rounded-full border border-fg/40 px-7 py-4 font-semibold no-underline hover:border-fg">hello@example.com</a>
      </div>
    </div>
    <address class="text-lg not-italic leading-relaxed md:justify-self-end md:text-right">Halden Roasters<br>Thorvald Meyers gate 41<br>0555 Oslo, Norway</address>
  </div>
  <footer class="${WRAP} flex flex-wrap justify-between gap-4 border-t border-fg/15 py-8 text-sm text-fg/70">
    <p>© 2026 Halden Roasters</p>
    <a href="#intro" class="no-underline hover:text-fg">Back to top</a>
  </footer>
</section>`;

export const PRODUCT_SITE: Site = {
  page: {
    name: "Halden Roasters",
    slug: "halden-roasters",
    shareTitle: "Halden Roasters: Roast No. 07",
    shareDescription: "Small-batch coffee from Oslo, roasted every Thursday and shipped the same afternoon.",
  },
  theme: {
    colors: { accent: "#d9a25f", bg: "#17110d", surface: "#221914", fg: "#f2e9dd", muted: "#a99a8b", line: "#3a2e26" },
    fonts: { display: "Fraunces", body: "DM Sans" },
    corners: "soft",
    mode: "dark",
  },
  sections: [
    { id: "pdintro01", name: "Intro", hidden: false, html: intro },
    { id: "pdcoffee1", name: "Coffees", hidden: false, html: coffeesSection },
    { id: "pdprocess", name: "Process", hidden: false, html: process },
    { id: "pdbrew001", name: "Brew", hidden: false, html: brew },
    { id: "pdsubscr1", name: "Subscribe", hidden: false, html: subscribe },
    { id: "pdvisit01", name: "Visit", hidden: false, html: visit },
  ],
};
