/**
 * What the template picker needs to know about each template, without the
 * templates' HTML, so the landing page stays small. The sites themselves are in
 * `./index.ts`.
 */

export const TEMPLATE_IDS = ["product", "personal", "local"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export type TemplateInfo = {
  id: TemplateId;
  name: string;
  description: string;
  /** What the prompt box asks for once this template is picked. */
  placeholder: string;
  /** The nudge when the prompt box is sent empty. */
  ask: string;
  /** One example prompt, offered as a chip. */
  example: { label: string; text: string };
};

export const TEMPLATE_CATALOG: TemplateInfo[] = [
  {
    id: "product",
    name: "Product launch",
    description: "A launch page for something you make and sell: the product, how it’s made, prices and where to get it.",
    placeholder: "Describe your product: what it is, who it’s for and what it costs…",
    ask: "Describe your product first: what it is and who it’s for.",
    example: {
      label: "Coffee roastery",
      text: "Bracken is a small coffee roastery in Leeds. We roast three single-origin coffees every week, from £9 a bag, and ship them anywhere in the UK. Subscriptions every two weeks or every month. Tastings on Saturday mornings.",
    },
  },
  {
    id: "personal",
    name: "Personal site",
    description: "A portfolio for one person: your work, your story and how to reach you.",
    placeholder: "Paste your resume, or describe yourself: “Architect in Lisbon, 8 years, small houses and renovations…”",
    ask: "Paste your resume or write a line about yourself first.",
    example: {
      label: "Architect",
      text: "Architect in Copenhagen with 9 years of experience. I run a small studio designing timber houses and summer cabins for private clients. Before that I worked at a large firm for 5 years.",
    },
  },
  {
    id: "local",
    name: "Local business",
    description: "A studio, shop or café, with a timetable, prices and how to find you.",
    placeholder: "Describe your business: what you offer, where you are, your hours and prices…",
    ask: "Describe your business first: what you offer and where you are.",
    example: {
      label: "Pilates studio",
      text: "Ritmo is a reformer pilates studio in Valencia, with six people per class. Intro class €15, a single class €25, ten classes €200. Open Monday to Saturday, 7:00 to 20:00, on Carrer de Sueca 41.",
    },
  },
];

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && (TEMPLATE_IDS as readonly string[]).includes(value);
}

export function templateInfo(id: TemplateId): TemplateInfo {
  return TEMPLATE_CATALOG.find((t) => t.id === id)!;
}
