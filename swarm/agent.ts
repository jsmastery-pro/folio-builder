import type { BrowserContext, Page } from "playwright";
import { z } from "zod";

import type { Budget } from "./budget.ts";
import { BASE_URL, MAX_SESSION_MINUTES, MAX_SNAPSHOT_CHARS, MAX_STEPS, TEST_CARD, TEST_CODE } from "./config.ts";
import { askModel } from "./model.ts";
import type { Persona } from "./persona.ts";

/** One action the AI user takes. Strict structured output needs every field, so unused ones are null. */
const stepSchema = z.object({
  thought: z.string().describe("What you notice and why you do this next, in your own voice, one or two sentences."),
  action: z.enum(["click", "type", "press", "scroll", "wait", "go_back", "open_url", "close_tab", "end_session"]),
  ref: z.string().nullable().describe("For click and type: the element's ref from the snapshot, like e23 or f1e4."),
  text: z.string().nullable().describe("For type: the text to enter. It replaces what's in the field."),
  submit: z.boolean().nullable().describe("For type: press Enter afterwards."),
  key: z.string().nullable().describe("For press: a key like Enter, Escape or Tab."),
  direction: z.enum(["up", "down"]).nullable().describe("For scroll."),
  seconds: z.number().nullable().describe("For wait: up to 30."),
  url: z.string().nullable().describe("For open_url: an address on this site, like /dashboard or a /s/ link you were given."),
  stop_reason: z.string().nullable().describe("For end_session: why you're stopping now, honestly, in your own words."),
  will_come_back: z.boolean().nullable().describe("For end_session: would you really come back to this site another day?"),
  believes_published: z.boolean().nullable().describe("For end_session: do you think your site is live at a link?"),
  believes_paid: z.boolean().nullable().describe("For end_session: did you pay for Pro?"),
});
type Step = z.infer<typeof stepSchema>;

export type SessionEnd = {
  reason: string;
  /** Who ended it: the AI user, or a limit. */
  by: "user" | "step_limit" | "time_limit" | "budget" | "error";
  willComeBack: boolean;
  believesPublished: boolean;
  believesPaid: boolean;
};

export type SessionLog = { steps: string[]; end: SessionEnd; urls: string[] };

function instructions(persona: Persona, email: string, earlier: string | null): string {
  return `You are ${persona.name}. ${persona.background}

What you want: ${persona.goal}
What you have to give it:
<<<
${persona.materials}
>>>
Patience: ${persona.patience}. ${persona.patience_detail}
Paying: ${persona.paying}. ${persona.paying_detail}
Comfort with tech: ${persona.tech_comfort}. How you write: ${persona.style}
${earlier ? `\nYou've been on this site before:\n${earlier}\n` : ""}
You're using a website called Folio in a real browser. Behave exactly like this person would, at their pace and with their patience. Every decision is yours: whether to sign up, what to write, what to change, whether the result is good enough to publish, whether to pay, and when to stop. Don't do something just because it's there, don't be polite to the product, and leave whenever this person would leave. Judge what the site shows you; don't assume something worked unless the page says so.

Things you know:
- Your email: ${email}. If a sign-up or sign-in asks for a verification code, the one in your inbox is ${TEST_CODE}. If it asks for a password, use the one you'd make up, and remember it.
- Only if you decide to pay: card ${TEST_CARD.number}, expiry ${TEST_CARD.expiry}, CVC ${TEST_CARD.cvc}, ZIP ${TEST_CARD.zip}.

Each turn you get the address, the tabs, a snapshot of the page (elements have refs like [ref=e23]; refs inside frames look like f1e4), a small screenshot, and your last steps. Answer with exactly one action:
- click {ref}; type {ref, text, submit}; press {key}; scroll {direction}; wait {seconds} (for something that's loading or being written); go_back; open_url {url} (this site only); close_tab;
- end_session {stop_reason, will_come_back, believes_published, believes_paid} when you're done for now, for good or bad.
Fill the fields your action needs and set the others to null.`;
}

/** Runs one browser session for an AI user until they stop or a limit is reached. */
export async function runSession(params: {
  context: BrowserContext;
  persona: Persona;
  email: string;
  startUrl: string;
  referer?: string;
  earlier: string | null;
  budget: Budget;
  userKey: string;
  log: (line: string) => void;
}): Promise<SessionLog> {
  const { context, budget, userKey, log } = params;
  const pages: Page[] = [];
  let page = await context.newPage();
  pages.push(page);
  context.on("page", (opened) => {
    pages.push(opened);
    page = opened;
  });
  // Count the app's AI requests for the budget (the app pays for them).
  context.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== "POST") return;
    if (path === "/api/ai/build") budget.addAppRequest(userKey, "build");
    else if (path === "/api/ai/edit") budget.addAppRequest(userKey, "edit");
  });

  const steps: string[] = [];
  const urls = new Set<string>();
  const started = Date.now();
  const system = instructions(params.persona, params.email, params.earlier);
  const end = (by: SessionEnd["by"], reason: string, step?: Step): SessionLog => ({
    steps,
    urls: [...urls],
    end: {
      by,
      reason,
      willComeBack: step?.will_come_back ?? false,
      believesPublished: step?.believes_published ?? false,
      believesPaid: step?.believes_paid ?? false,
    },
  });

  await page.goto(params.startUrl, { waitUntil: "load", referer: params.referer });

  for (let n = 1; ; n++) {
    if (budget.exhausted()) return end("budget", "The run's budget ran out.");
    if (n > MAX_STEPS) return end("step_limit", `Stopped after ${MAX_STEPS} actions.`);
    const minutes = (Date.now() - started) / 60_000;
    if (minutes > MAX_SESSION_MINUTES) return end("time_limit", `Stopped after ${MAX_SESSION_MINUTES} minutes.`);

    if (page.isClosed()) page = pages.filter((p) => !p.isClosed()).at(-1) ?? (await context.newPage());
    await page.waitForLoadState("domcontentloaded", { timeout: 10_000 }).catch(() => {});
    urls.add(page.url());

    let snapshot = await page.ariaSnapshot({ mode: "ai", timeout: 10_000 }).catch((e: unknown) => `(no snapshot: ${String(e).slice(0, 120)})`);
    if (snapshot.length > MAX_SNAPSHOT_CHARS) snapshot = `${snapshot.slice(0, MAX_SNAPSHOT_CHARS)}\n… (the rest of the page is cut off; scroll to see more)`;
    const screenshot = await page.screenshot({ type: "jpeg", quality: 50, timeout: 10_000 }).catch(() => undefined);
    const open = pages.filter((p) => !p.isClosed());

    const text = `Address: ${page.url()}
Tabs: ${open.length}${open.length > 1 ? ` (you're on tab ${open.indexOf(page) + 1})` : ""}
Time on the site this visit: ${minutes.toFixed(1)} minutes, ${n - 1} actions so far.

Your last steps:
${steps.slice(-14).join("\n") || "(none yet: you just arrived)"}

Page snapshot:
${snapshot}`;

    let step: Step;
    try {
      step = await askModel({ budget, userKey, instructions: system, text, image: screenshot, schema: stepSchema, name: "next_step" });
    } catch (error) {
      return end("error", `The model failed: ${String(error).slice(0, 200)}`);
    }

    if (step.action === "end_session") {
      steps.push(`${n}. end: ${step.stop_reason ?? ""}`);
      log(`end: ${step.stop_reason}`);
      return end("user", step.stop_reason ?? "No reason given.", step);
    }

    const result = await act(page, step).catch((e: unknown) => `failed: ${String(e).split("\n")[0].slice(0, 160)}`);
    const line = `${n}. ${describe(step)} → ${result} | ${step.thought.slice(0, 160)}`;
    steps.push(line);
    log(line);
    await page.waitForTimeout(700);
  }

  async function act(current: Page, step: Step): Promise<string> {
    switch (step.action) {
      case "click": {
        if (!step.ref) return "no ref given";
        await current.getByRef(step.ref).click({ timeout: 8000 });
        return "ok";
      }
      case "type": {
        if (!step.ref) return "no ref given";
        const target = current.getByRef(step.ref);
        await target.fill(step.text ?? "", { timeout: 8000 });
        if (step.submit) await target.press("Enter");
        return "ok";
      }
      case "press":
        await current.keyboard.press(step.key || "Enter");
        return "ok";
      case "scroll":
        await current.mouse.wheel(0, step.direction === "up" ? -700 : 700);
        return "ok";
      case "wait": {
        const seconds = Math.min(Math.max(step.seconds ?? 5, 1), 30);
        await current.waitForTimeout(seconds * 1000);
        return `waited ${seconds}s`;
      }
      case "go_back":
        await current.goBack({ timeout: 15_000 });
        return "ok";
      case "open_url": {
        const url = new URL(step.url ?? "/", BASE_URL);
        if (url.origin !== new URL(BASE_URL).origin) return "refused: only this site";
        await current.goto(url.toString(), { waitUntil: "load", timeout: 30_000 });
        return "ok";
      }
      case "close_tab": {
        if (pages.filter((p) => !p.isClosed()).length < 2) return "refused: it's the only tab";
        await current.close();
        page = pages.filter((p) => !p.isClosed()).at(-1)!;
        return "ok";
      }
      default:
        return "unknown action";
    }
  }
}

function describe(step: Step): string {
  switch (step.action) {
    case "click":
      return `click ${step.ref}`;
    case "type":
      return `type into ${step.ref}: "${(step.text ?? "").slice(0, 80).replace(/\s+/g, " ")}"${step.submit ? " + Enter" : ""}`;
    case "press":
      return `press ${step.key}`;
    case "scroll":
      return `scroll ${step.direction ?? "down"}`;
    case "wait":
      return `wait ${step.seconds ?? 5}s`;
    case "open_url":
      return `open ${step.url}`;
    default:
      return step.action;
  }
}
