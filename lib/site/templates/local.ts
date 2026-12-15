import type { Site } from "../types";

import { photo } from "./photos";

/**
 * Local business: a small pilates studio. One shape repeats, an arch like the
 * studio's window, for the hero photo, the steps and the team. The timetable is
 * a real table and the prices are set like a menu. The studio is made up; the
 * photos are free Unsplash photos, linked directly.
 */

const WRAP = "mx-auto max-w-6xl px-6 md:px-10";
const BOOK = "https://example.com/book";

const intro = `
<header class="overflow-hidden">
  <nav class="${WRAP} flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-6">
    <a href="#intro" class="font-display text-2xl no-underline">Pausa</a>
    <div class="order-last flex w-full flex-wrap gap-x-6 gap-y-2 text-sm text-muted md:order-none md:w-auto md:gap-x-8">
      <a href="#timetable" class="no-underline hover:text-fg">Timetable</a>
      <a href="#first-visit" class="no-underline hover:text-fg">First visit</a>
      <a href="#prices" class="no-underline hover:text-fg">Prices</a>
      <a href="#team" class="no-underline hover:text-fg">Team</a>
      <a href="#visit" class="no-underline hover:text-fg">Visit</a>
    </div>
    <a href="${BOOK}" class="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent no-underline hover:bg-fg hover:text-bg">Book a class</a>
  </nav>
  <div class="${WRAP} grid items-end gap-14 pb-20 pt-10 md:grid-cols-[1.2fr_1fr] md:gap-16 md:pb-28 md:pt-16">
    <div class="md:pb-8">
      <h1 class="text-7xl leading-[0.9] tracking-[-0.02em] sm:text-8xl lg:text-[10rem]">Pausa</h1>
      <p class="mt-8 max-w-md text-xl leading-relaxed md:text-2xl">Reformer pilates for eight people at a time, in a sunny old shopfront in Porto’s Bonfim.</p>
      <div class="mt-10 flex flex-wrap gap-3">
        <a href="${BOOK}" class="rounded-full bg-accent px-7 py-4 font-semibold text-on-accent no-underline hover:bg-fg hover:text-bg">Book your first class</a>
        <a href="#timetable" class="rounded-full border border-fg/30 px-7 py-4 font-semibold no-underline hover:border-fg">See the timetable</a>
      </div>
      <p class="mt-6 text-muted">Your first class is €12, with grip socks included.</p>
    </div>
    <div class="relative mx-auto w-full max-w-md">
      <div class="aspect-[4/5] overflow-hidden rounded-t-full">${photo("photo-1747238415033-b74eec07eb59", "A reformer class in a bright studio with arched windows", { width: 1000, height: 1250, eager: true })}</div>
      <p class="absolute -bottom-6 -left-2 grid size-28 rotate-[-8deg] place-items-center rounded-full bg-accent text-center text-sm font-semibold leading-tight text-on-accent sm:-left-8 md:size-32">Eight people<br>per class</p>
    </div>
  </div>
</header>`;

type Slot = [time: string, name: string] | null;
const week: [day: string, slots: Slot[]][] = [
  ["Mon", [["7:30", "Reformer Flow"], ["12:30", "Mat Basics"], ["19:00", "Strength"]]],
  ["Tue", [["8:00", "Slow Reformer"], null, ["18:30", "Reformer Flow"]]],
  ["Wed", [["7:30", "Reformer Flow"], ["12:30", "Strength"], ["19:00", "First Steps"]]],
  ["Thu", [["8:00", "Slow Reformer"], ["12:30", "Mat Basics"], ["18:30", "Strength"]]],
  ["Fri", [["7:30", "Reformer Flow"], null, ["18:00", "Slow Reformer"]]],
  ["Sat", [["9:30", "First Steps"], ["11:00", "Reformer Flow"], null]],
];
const BEGINNERS = new Set(["Mat Basics", "First Steps"]);

const cell = (slot: Slot) =>
  slot
    ? `<td class="py-5 pr-3 align-top"><span class="block font-semibold">${slot[0]}</span><span class="block text-muted">${slot[1]}</span>${
        BEGINNERS.has(slot[1])
          ? `<span class="mt-2 inline-block rounded-full bg-accent/20 px-2.5 py-0.5 text-xs font-semibold text-accent">Beginners</span>`
          : ""
      }</td>`
    : `<td class="py-5 pr-3 align-top text-muted">–</td>`;

const timetable = `
<section class="bg-surface py-20 md:py-28">
  <div class="${WRAP}">
    <div class="flex flex-wrap items-end justify-between gap-6">
      <h2 class="text-5xl leading-none md:text-7xl">This week</h2>
      <p class="max-w-sm leading-relaxed text-muted">Every class is 50 minutes. New to the reformer? Start with any class marked Beginners.</p>
    </div>
    <table class="mt-12 w-full table-fixed border-collapse text-left text-sm sm:text-base">
      <caption class="sr-only">Weekly class timetable</caption>
      <thead>
        <tr class="border-b border-line text-sm text-muted">
          <th class="w-14 py-3 font-normal sm:w-24">Day</th>
          <th class="py-3 font-normal">Morning</th>
          <th class="py-3 font-normal">Midday</th>
          <th class="py-3 font-normal">Evening</th>
        </tr>
      </thead>
      <tbody>${week
        .map(
          ([day, slots]) => `
        <tr class="border-b border-line">
          <th class="py-5 pr-3 align-top font-display text-xl font-normal sm:text-2xl">${day}</th>${slots.map(cell).join("")}
        </tr>`,
        )
        .join("")}
        <tr>
          <th class="py-5 pr-3 align-top font-display text-xl font-normal sm:text-2xl">Sun</th>
          <td colspan="3" class="py-5 align-top text-muted">Closed. See you on Monday.</td>
        </tr>
      </tbody>
    </table>
  </div>
</section>`;

const steps = [
  ["Book the €12 intro class", "Pick any class marked Beginners. We keep two places in each one for new people."],
  ["Arrive ten minutes early", "We’ll show you around the reformer, set the springs for you and ask about any injuries."],
  ["Take it slowly", "Your instructor checks in during class. Any class pack you buy that day is 10% off."],
];

const firstVisit = `
<section class="${WRAP} py-20 md:py-28">
  <div class="max-w-2xl">
    <h2 class="text-5xl leading-none md:text-7xl">Your first visit</h2>
    <p class="mt-6 text-lg leading-relaxed text-muted">Never been on a reformer? Most of our regulars hadn’t either. Here’s how your first time goes.</p>
  </div>
  <ol class="mt-14 grid gap-12 md:mt-20 md:grid-cols-3 md:gap-10">${steps
    .map(
      ([title, text], i) => `
    <li>
      <span class="grid h-20 w-16 place-items-center rounded-t-full bg-accent pt-3 font-display text-3xl text-on-accent">${i + 1}</span>
      <h3 class="mt-7 text-2xl leading-tight md:text-3xl">${title}</h3>
      <p class="mt-3 leading-relaxed text-muted">${text}</p>
    </li>`,
    )
    .join("")}
  </ol>
  <div class="mt-16 aspect-[4/3] overflow-hidden rounded-3xl md:mt-24 md:aspect-[21/9]">${photo("photo-1717500252297-b09508db7ceb", "Reformers and plants in the studio", { width: 2000, height: 860 })}</div>
</section>`;

const prices = [
  ["Intro class", "For your first visit only", "€12"],
  ["Single class", "Any class, any time", "€24"],
  ["Five classes", "€22 a class, valid for three months", "€110"],
  ["Ten classes", "€20 a class, valid for four months", "€200"],
  ["Unlimited", "Every class for a month, cancel any time", "€160"],
];

const pricesSection = `
<section class="bg-surface py-20 md:py-28">
  <div class="${WRAP} grid gap-12 md:grid-cols-[1fr_1.5fr] md:gap-20">
    <div>
      <h2 class="text-5xl leading-none md:text-7xl">Prices</h2>
      <p class="mt-6 max-w-sm text-lg leading-relaxed text-muted">Packs can be shared with someone you live with. Cancel up to 12 hours before a class and it goes back on your pack.</p>
    </div>
    <dl class="border-t border-line">${prices
      .map(
        ([name, note, price]) => `
      <div class="flex items-end gap-4 border-b border-line py-6">
        <dt class="shrink-0"><span class="block font-display text-2xl md:text-3xl">${name}</span><span class="mt-1 block text-sm text-muted">${note}</span></dt>
        <span class="mb-2 hidden flex-1 border-b border-dotted border-muted sm:block"></span>
        <dd class="ml-auto font-display text-2xl md:text-3xl">${price}</dd>
      </div>`,
      )
      .join("")}
    </dl>
  </div>
</section>`;

const people = [
  ["Inês Barros", "Founder. Teaching since 2014, and still takes the 7:30 on Mondays.", "photo-1772989665252-7cb41ae759cc"],
  ["Rui Matos", "Strength classes. A former rower, so your back will thank him.", "photo-1508341591423-4347099e1f19"],
  ["Clara Neves", "Beginners and Slow Reformer. Patient, precise and good at explaining springs.", "photo-1674932668403-33398b81c92f"],
];

const team = `
<section class="${WRAP} py-20 md:py-28">
  <h2 class="text-5xl leading-none md:text-7xl">The team</h2>
  <ul class="mt-14 grid gap-12 sm:grid-cols-3 sm:gap-8 md:mt-20">${people
    .map(
      ([name, text, id]) => `
    <li class="grid grid-cols-[6.5rem_1fr] items-end gap-5 sm:block">
      <div class="aspect-[4/5] overflow-hidden rounded-t-full bg-surface">${photo(id, `Portrait of ${name}`, { width: 700, height: 875 })}</div>
      <div>
        <h3 class="text-2xl sm:mt-6 md:text-3xl">${name}</h3>
        <p class="mt-2 leading-relaxed text-muted">${text}</p>
      </div>
    </li>`,
    )
    .join("")}
  </ul>
</section>`;

const hours = [
  ["Monday to Friday", "7:00 to 21:00"],
  ["Saturday", "9:00 to 13:00"],
  ["Sunday", "Closed"],
];

const visit = `
<section class="px-3 pb-3 md:px-5 md:pb-5">
  <div class="rounded-4xl bg-accent px-6 py-16 text-on-accent md:px-16 md:py-24">
    <div class="grid gap-14 md:grid-cols-2 md:items-end">
      <div>
        <h2 class="text-5xl leading-none text-balance md:text-7xl">Come and see us</h2>
        <address class="mt-8 text-xl not-italic leading-relaxed md:text-2xl">Rua do Bonfim 214<br>4300-068 Porto, Portugal</address>
        <div class="mt-10 flex flex-wrap gap-3">
          <a href="https://www.google.com/maps/search/?api=1&amp;query=Rua+do+Bonfim+214+Porto" target="_blank" rel="noopener noreferrer" class="rounded-full bg-bg px-7 py-4 font-semibold text-fg no-underline hover:bg-surface">Get directions</a>
          <a href="mailto:ola@example.com" class="rounded-full border border-current px-7 py-4 font-semibold no-underline">ola@example.com</a>
        </div>
      </div>
      <dl class="text-lg md:text-xl">${hours
        .map(
          ([days, time]) => `
        <div class="flex justify-between gap-6 border-b border-current/25 py-4"><dt>${days}</dt><dd class="font-semibold">${time}</dd></div>`,
        )
        .join("")}
      </dl>
    </div>
  </div>
  <footer class="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-3 py-8 text-sm text-muted md:px-5">
    <p>© 2026 Pausa Pilates</p>
    <a href="https://www.instagram.com" target="_blank" rel="noopener noreferrer" class="no-underline hover:text-fg">Instagram</a>
  </footer>
</section>`;

export const LOCAL_SITE: Site = {
  page: {
    name: "Pausa Pilates",
    slug: "pausa-pilates",
    shareTitle: "Pausa Pilates, reformer classes in Porto",
    shareDescription: "Small-group reformer pilates in Bonfim, Porto. Eight people per class, and your first class is €12.",
  },
  theme: {
    colors: { accent: "#f2a47f", bg: "#1d3328", surface: "#253f31", fg: "#f2ece0", muted: "#aab8a6", line: "#375544" },
    fonts: { display: "Young Serif", body: "Figtree" },
    corners: "round",
    mode: "dark",
  },
  sections: [
    { id: "lbintro01", name: "Intro", hidden: false, html: intro },
    { id: "lbtimes01", name: "Timetable", hidden: false, html: timetable },
    { id: "lbfirst01", name: "First visit", hidden: false, html: firstVisit },
    { id: "lbprice01", name: "Prices", hidden: false, html: pricesSection },
    { id: "lbteam001", name: "Team", hidden: false, html: team },
    { id: "lbvisit01", name: "Visit", hidden: false, html: visit },
  ],
};
