import { z } from "zod";

import type { Budget } from "./budget.ts";
import { askModel } from "./model.ts";

/** The kinds of people Folio is for. The persona type goes into `?swarm=` and onto every event. */
export const PERSONA_TYPES = [
  "developer",
  "designer",
  "student",
  "job-seeker",
  "freelancer",
  "small-business",
  "founder",
  "career-changer",
] as const;

export const personaSchema = z.object({
  name: z.string().describe("Full name."),
  persona_type: z.enum(PERSONA_TYPES),
  background: z.string().describe("Who they are, in 2 or 3 sentences: job, place, situation."),
  goal: z.string().describe("What they want from Folio and why now, in their own terms."),
  materials: z
    .string()
    .describe("What they have to give it: a short resume or a description in their own words, 60 to 250 words, realistic and specific."),
  patience: z.enum(["low", "medium", "high"]),
  patience_detail: z.string().describe("What would make them give up, and how quickly."),
  paying: z.enum(["never", "only_if_it_earns_it", "happy_to_pay"]),
  paying_detail: z.string().describe("How they feel about paying $9 a month for a tool like this."),
  tech_comfort: z.enum(["low", "medium", "high"]),
  style: z.string().describe("How they write and ask for things: terse, chatty, picky, vague, typo-prone…"),
});
export type Persona = z.infer<typeof personaSchema>;

const INSTRUCTIONS = `You invent realistic people who might try Folio, a website that builds a one-page site (a portfolio, a personal site, a product launch page or a local business page) from a resume or a description, with an AI you can ask for changes. It costs nothing to start; Pro is $9 a month.

Make each person specific and believable, with their own reasons, limits and quirks. Spread them out: some are impatient, some are thorough, many will never pay for software, a few would happily pay. Don't make everyone enthusiastic about the product. Write the materials the way that person really would.`;

/** Where people live and how old they are: a random starting point, so 50 personas don't all come out alike. */
const PLACES = [
  "the US Midwest", "Texas", "California", "New York", "the UK", "Ireland", "Germany", "the Netherlands", "Portugal", "Spain",
  "Italy", "Poland", "Sweden", "Nigeria", "Kenya", "South Africa", "Egypt", "India", "Pakistan", "Bangladesh", "the Philippines",
  "Indonesia", "Vietnam", "Japan", "South Korea", "Australia", "New Zealand", "Canada", "Mexico", "Brazil", "Argentina", "Colombia",
];
const AGES = ["19 to 24", "25 to 32", "33 to 40", "41 to 50", "51 to 65"];
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Personas are written one at a time, so each one sees every earlier one in the run. */
let queue: Promise<unknown> = Promise.resolve();

/** A new persona, different from the ones already in this run. */
export function createPersona(budget: Budget, userKey: string, type: Persona["persona_type"], others: Persona[]): Promise<Persona> {
  const next = queue.then(async () => {
    const taken = others.map((p) => `- ${p.name}: ${p.persona_type}, patience ${p.patience}, paying ${p.paying}. ${p.background}`).join("\n");
    const names = others.map((p) => p.name).join(", ");
    const persona = await askModel({
      budget,
      userKey,
      instructions: INSTRUCTIONS,
      text: `Persona type: ${type}. They live in ${pick(PLACES)} and are ${pick(AGES)} years old. Give them a name that fits where they're from, and not one of the names you'd reach for first.${names ? `\nNames already taken in this run, don't reuse them or their first names: ${names}.` : ""}${taken ? `\n\nAlready in this run (make this one clearly different):\n${taken}` : ""}`,
      schema: personaSchema,
      name: "persona",
    });
    const typed = { ...persona, persona_type: type };
    others.push(typed);
    return typed;
  });
  queue = next.catch(() => {});
  return next;
}
