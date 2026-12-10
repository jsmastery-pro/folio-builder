# Folio build guide

A step-by-step guide to building Folio from start to a live URL with Claude Code, using the exact prompts from the video scripts (`tasks/scripts/`). It's the dry run for the recording: whatever breaks here gets fixed in the scripts before Adrian records.

Last updated 2026-12-10.

**How to use it**

- Work top to bottom. Each step has: setup before, the prompt(s), what "done" looks like, and known problems.
- Paste the prompts exactly as written. If you have to change one to make it work, write down the change in the log at the end. Those changes go back into the scripts.
- Use plan mode (Shift+Tab) where it says so. Approve the plan only if it stays inside the step.
- After every step: commit, open a pull request, let CodeRabbit review, merge. The scripts do this from the safety step on.

---

## 0. Before you start

### Tools on your machine

| Tool | Check | Notes |
|---|---|---|
| Node 18+ | `node -v` | You have v24 |
| pnpm | `pnpm -v` | The video uses pnpm everywhere |
| Claude Code | `claude --version` | Latest version |
| Vercel CLI | `vercel --version` | Installed (v68). Run `vercel login` with your personal account |
| Bun | `bun -v` | **Missing.** Install from https://bun.sh. Vercel's plugin needs it |
| Vercel plugin for Claude Code | `/plugin` inside Claude Code | **Not installed in Claude Code yet.** `npx plugins add vercel/vercel-plugin`, then check `/plugin` lists it |
| Prisma plugin for Claude Code | `/plugin` | Installed |
| GitHub CLI | `gh --version` | For pull requests from the terminal (optional) |

### Accounts and settings

| Service | What to set up before | Used in |
|---|---|---|
| **GitHub** | An empty repo for Folio, in a place the JS Mastery CodeRabbit account can see | From step 2d |
| **CodeRabbit** | Log in with the JS Mastery d.o.o. account (contact@jsmastery.pro). Connect the Folio repo. Check under Secure that the 3 Deep Scans are there | Every pull request; Deep Scan in 2l |
| **PostHog** | Account only. The "Folio" project is created in step 2a | 2a onward |
| **PostHog, later** | Turn on session replay and error tracking (project settings). A second project "Folio – portfolio views". A personal API key with **Query Read** | Replay/errors: before the AI users. The rest: step 2i |
| **Clerk** | Account only. The app is created in step 2c | 2c, 2j |
| **Clerk, later** | Billing on (development gateway) and the Pro plan (key `pro`, $9/month) | Step 2j |
| **Prisma** | Account, a project and a Prisma Postgres database for Folio. Keep the connection string ready | Step 2h |
| **Vercel** | Personal account, signed in with the CLI. Don't create a project or Blob store yourself | 2h, 2l |
| **Anthropic** | An API key with credit | Step 2f |

**Clean up first:** the test project `folio-blob-test` (with its Blob store and deployment) is still on your personal Vercel account from my test. Delete it in Vercel → Project → Settings → Delete, and the store under Storage.

### This folder

- `BUILD-GUIDE.md`: this guide. It stays here; don't copy it into the project (it has internal notes).
- `starter/`: exactly what viewers download (the same files as `folio-starter-files.zip`). These go into the project:

- `CLAUDE.md`: the rules file
- `prototype/index.html` and `prototype/editor.html`: the landing page and editor design
- `prototype-prompt.md`: the prompt template for prototypes
- `inspiration/`: 7 portfolio screenshots for the templates step, plus `SOURCES.md`

### Environment variables you'll end up with

Claude Code picks the exact names. Expect something like this in `.env.local`:

| Variable | From | Step |
|---|---|---|
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` | PostHog wizard | 2a |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk setup | 2c |
| `ANTHROPIC_API_KEY` | Anthropic console | 2f |
| `DATABASE_URL` | Prisma console | 2h |
| `BLOB_READ_WRITE_TOKEN` | Vercel CLI (Claude creates it) | 2h |
| Views project API key, personal API key, views project ID | PostHog | 2i |

Never commit `.env.local` or `.env`. `CLAUDE.md` tells Claude to keep `.env.example` up to date.

---

## 1. Plan

**Create the project and add the starter files**

```bash
pnpm create next-app@latest folio
cd folio
```

Pick TypeScript, Tailwind, App Router, ESLint. Then:

- Copy `starter/prototype/` and `starter/inspiration/` into `folio/`.
- Copy `starter/CLAUDE.md` into `folio/`, replacing the one Next.js created.
- `prototype-prompt.md` isn't needed for the build. It's only shown on camera.

Your project should now have:

```text
folio/
├── CLAUDE.md          ← ours, not the Next.js one
├── prototype/
│   ├── index.html     ← the landing page design
│   └── editor.html    ← the editor design
├── inspiration/       ← 7 screenshots for the templates step
└── ...the Next.js files
```

Open `prototype/index.html` in the browser once and click through to the editor, so you know what Claude is building toward.

```bash
claude
```

**Prompt: the spec**

```text
We're building Folio, an AI portfolio builder. Read CLAUDE.md, prototype/index.html
and prototype/editor.html first.

Write docs/spec.md: a short spec a developer could build from, under 150 lines.
Cover:
- Who it's for, and the one flow that matters: describe yourself → the AI builds
  the page live → edit → publish → share.
- Features: landing page; Clerk sign-up; prompt to a live AI build (design brief,
  then one section at a time); a few templates as an optional starting point that
  the AI fills with the user's story; the editor as in the prototype; photo and project
  image uploads; publish to /s/[slug] with a view counter; dashboard and settings;
  Free and Pro plans (Free: 10 AI edits a month, badge, 7 days of stats;
  Pro $9: 200 edits, no badge, full stats).
- The site format and safety rules from CLAUDE.md.
- Analytics: the funnel prompt_submitted → signed_up → site_generated →
  site_edited → site_published, plus paywall_shown, checkout_started,
  subscription_started. One flag, free-ai-allowance. One experiment comparing a
  fast and a strong model for the first draft. One survey question after the
  first build.
- Out of scope: custom domains, multiple pages, forms, teams.
End with a build order. Make each step small enough to finish in one session,
and make sure each one ends with something I can see working in the browser.
If anything important is unclear, ask me before you write the spec.
```

**Check the build order.** The scripts follow this order. If Claude's order differs, adjust it with a short prompt (in the video: "Swap the order: publishing comes before billing."):

1. PostHog and the events file
2. Landing page
3. Accounts (Clerk)
4. Site format and safety layer
5. Editor
6. AI build and chat edits
7. Templates
8. Saving (Prisma) and uploads (Vercel Blob)
9. Publishing and portfolio views
10. Billing
11. Flag, experiment, survey
12. Deploy

**Then add this to `CLAUDE.md`:**

```md
## Spec
The spec and the build order are in `docs/spec.md`. Before you start a step, read that step there.
```

**Log:** Claude's original build order, and the questions it asked before writing the spec.

---

## 2a. PostHog

**Setup:** in PostHog, create a project called "Folio".

```bash
npx -y @posthog/wizard@latest
```

Log in, pick the "Folio" project, say **yes** to installing PostHog's MCP server.

**Prompt**

```text
Create the typed events file from the analytics section of docs/spec.md: one
place that defines every event and its properties, with a helper for the
browser and one for the server. Every event should also carry environment
(dev or prod) and simulated. If the PostHog wizard added any events, move them
into this file too. Also send errors to PostHog error tracking, from the browser
and the server.
```

**Done when:** `pnpm dev`, open `localhost:3000`, and a `$pageview` shows in PostHog → Activity → live events with `environment: dev`.

**Watch for:**
- Where the wizard writes the keys (`.env` or `.env.local`). Note it.
- Session replay and error tracking: check whether the wizard turned them on. If not, turn them on in project settings.

---

## 2b. Landing page

**Prompt**

```text
Build the landing page from prototype/index.html. Match its layout, copy and
styles, and set up the fonts and colors as shared tokens so the editor can
reuse them later.
When someone submits the prompt box, fire prompt_submitted with whether they
used one of the example chips, keep the prompt so sign-up can pick it up later,
and send them to /sign-up.
```

**Done when:** the page matches the prototype on desktop and phone width. Submitting a prompt sends `prompt_submitted` with `used_example` and lands on `/sign-up`, which doesn't exist yet. That's expected.

**Watch for:** the prototype has a feature card saying "No templates". Leave it for now; the templates step fixes it.

---

## 2c. Accounts (Clerk)

**Setup:** Clerk dashboard → create the application "Folio" → turn on Email, Google and GitHub.

**Prompt 1: Clerk's own setup prompt.** Clerk dashboard → Overview → Next.js → **Agent setup → Copy prompt**. Paste it into Claude Code as is.
- Say yes to its checklist.
- Sign in to Clerk in the browser when it asks.
- Sign-in methods: already set in the dashboard.
- Organizations: **no**.

**Prompt 2, only if the sign-up page doesn't look like Folio**

```text
The sign-in and sign-up pages don't match our app. Style them like the
prototype: our fonts, colors and corners.
```

**Prompt 3**

```text
Next step from the build order: accounts. Everything except the landing page
and /s/ pages needs an account. After sign-up, keep the prompt they typed on the
landing page and show it on a simple "your portfolio is coming" page; the AI
will build from it in a later step. Fire signed_up once for a new account, and
identify them in PostHog with their Clerk user id.
```

**Done when:** in a private window, type the Lisbon prompt on the landing page, sign up with Google, land on "your portfolio is coming" with the prompt shown. In PostHog → People, the new person has `$pageview` and `prompt_submitted` from before sign-up, then `signed_up`.

> Lisbon prompt: "Frontend engineer in Lisbon, 5 years, React and design systems. I rebuilt my company's checkout and cut load time in half."

**Log:** what Clerk's setup prompt installed (plugin, skills, MCP), and whether the sign-up page needed prompt 2.

---

## 2d. Safety layer

**Setup:** CodeRabbit is connected to the repo. This step opens the first pull request.

**Plan mode on.**

```text
Next step from the build order: the site format and the safety layer. A site is
sections of HTML plus a theme, like CLAUDE.md says. Build sanitize(), the small
set of functions that are the only way to change a site, and a renderer. Add
tests that try to sneak in scripts, event handlers, iframes and javascript links,
and check every one gets stripped. Add one hand-written sample portfolio on a dev
page so we can see the renderer work.
```

**Done when:** `pnpm test` passes (check the script name in `package.json`), the dev page shows the sample portfolio, and it looks good at phone width.

**Then:** commit, push, open the pull request. Note what CodeRabbit flags. If it's real, apply it:

```text
Apply CodeRabbit's suggestion on the sanitizer and push.
```

**Watch for:** Tailwind classes inside saved HTML. If compiling Tailwind per site is a pain, the fallback is a fixed, precompiled set of utility classes the AI must stick to. **Log** which way Claude went.

---

## 2e. Editor

**Plan mode on.**

```text
Next step from the build order: the editor. Build it from prototype/editor.html,
loading the sample portfolio for now. Hand editing only, the AI comes in the
next step: click to edit text, the floating toolbar, the Look and Sections tabs,
undo, and the desktop and phone preview. Every change goes through the site
functions. Fire site_edited with the kind of edit, but not on every keystroke.
```

**Done when:** the editor matches the prototype. Click-to-edit, the toolbar, the Look and Sections tabs, undo and the phone preview work. `site_edited` arrives once per edit with its kind, not per keystroke.

**Watch for:** image editing only has placeholders until step 2h. That's expected.

---

## 2f. AI build and chat edits

**Setup:** `ANTHROPIC_API_KEY` in `.env.local`.

**Plan mode on.**

```text
Next step from the build order: the AI build. When someone submits a prompt,
first write a design brief (who they are, a visual direction, the sections their
portfolio needs), then write one section at a time and stream each one into the
editor through the site functions. Use a stronger Claude model for this first
draft. If the user has a prompt waiting from the landing page, start with that
one. Trace every model call with PostHog LLM analytics, and fire
site_generated when the page is done.
```

**Then:**

```text
Now the chat edits. When someone asks for a change, use a faster Claude model,
change only what they asked through the site functions, show what changed in the
chat with an undo button, and fire ai_edit_applied. If something is selected on
the page, the change applies to just that.
```

**Done when:** the waiting Lisbon prompt builds a full portfolio live, section by section. A chat edit changes only what was asked and can be undone. PostHog → LLM analytics shows each call with tokens and cost. `site_generated` and `ai_edit_applied` arrive.

**Check the model IDs** Claude wrote in the code. It may use old models from memory. Current models: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. Use Opus or Sonnet for the first draft and Haiku for chat edits. Log which ones, and the cost of one full build.

**Quality pass (important):** run 10–12 different prompts and tune the AI's instructions until every result is something you'd show:
- Developer (the Lisbon prompt)
- Designer: "Product designer in Berlin, mobile apps and branding. I want big type and bold color."
- Student: "Computer science student at TU Delft, graduating 2027. Built a campus food-waste app used by 2,000 students. Looking for a frontend internship."
- Freelancer, photographer, data scientist, a career changer
- One very short prompt ("I'm a dev") and one pasted full resume

**Log:** what you changed in the AI's instructions and why. The recording should start from the tuned version.

---

## 2g. Templates

**Plan mode on.**

```text
Next step from the build order: templates. Look at the screenshots in
inspiration/ and create 3 portfolio templates in our site format, stored in the
code so every user can pick them. Take the feel from the screenshots (type,
spacing, color, layout ideas), not their content or exact layout. Each template
needs a different structure, not just different colors. Folio sites are one
page, so turn any navigation in the screenshots into links to sections on the
same page. Fill them with a made-up person, and use our placeholder images.
```

**Check:** three really different structures; menus jump to sections on the same page; they follow the screenshots' look, **not** Folio's green and lime. `CLAUDE.md` says "Never invent a new look", which is meant for Folio's own screens. If Claude applies it to the templates, note it: that line may need changing before recording.

If one template is weak, one short fix prompt, for example: "The second one feels empty above the fold. Make the intro bigger and bolder, like the third screenshot."

**Then:**

```text
Now let people start from a template. Add a template picker to the landing page,
next to the prompt box. After picking one, they paste a resume or describe
themselves, and the AI rewrites the template's content for them while keeping
its design. Use the faster model for this. Add start (prompt or template) and
the template name to site_generated. The landing page still says there are no
templates, so update that text too.
```

**Done when:** pick the second template, paste the TU Delft student text, and the design stays while the content becomes the student's. `site_generated` has `start: template` and the template name. The "No templates" text is gone.

**Watch for:** templates getting mixed up with the editor's "Restyle with AI" directions from the prototype. They're separate features.

**Log:** if you changed the template prompt, the exact final version.

---

## 2h. Saving and uploads

**Setup:**
- Copy the Prisma Postgres connection string into `.env.local` as `DATABASE_URL`.
- The Prisma plugin is installed. Restart Claude Code if you just installed it.

**Plan mode on.**

```text
Next step: saving. The Prisma Postgres connection string is in .env.local as
DATABASE_URL; make sure the Prisma CLI can read it too. Set up Prisma ORM. Each
site belongs to a Clerk user and stores its draft. Autosave a moment after the
user stops editing, not on every change. Keep the last 20 versions so undo still
works after a reload. Add a dashboard that lists the user's sites.
```

**Check:** the schema has **no plan column** (plans come from Clerk). `prisma migrate` finds the database. Prisma's CLI reads `.env`, not `.env.local`, which is why the prompt mentions it. Log which Prisma ORM version Claude installed (7 or 8).

**Done when:** edit, wait a second, reload, and everything's still there. Undo works after the reload. Folio's dashboard lists the sites.

**Then the Blob store** (the Vercel CLI must be signed in to your personal account):

```text
Set up Vercel Blob for image uploads. Use the Vercel CLI with my personal Vercel
account: create a Vercel project called folio, link this folder to it, and
create a public Blob store for it. Make sure the Blob token ends up in
.env.local, and keep every value that's already in there.
```

**Check:** the store is **public**. `BLOB_READ_WRITE_TOKEN` is in `.env.local`, and your other keys are still there (comments get removed and keys sorted; that's normal).

**Then:**

```text
Now image uploads. Let signed-in users upload a profile photo and project images
to our Blob store: images only, up to 4 MB. Replace the placeholder image
picker with it, and make sure sanitize() allows our Blob host and no other
image host.
```

**Done when:** a real photo and a project image upload and show in the editor. An image URL from another site gets stripped.

**Log:** whether Claude used the Vercel plugin, the CLI, or both.

---

## 2i. Publishing and portfolio views

**Setup in PostHog:**
- A second project, "Folio – portfolio views". Its project API key goes in `.env.local`.
- A personal API key with **Query Read**, and the views project's ID, both in `.env.local`. Server only.

```text
Next step from the build order: publishing. Add a Publish button to the editor
that copies the current draft into a published version at /s/their-name.
Published pages are rendered on the server from the published version only, with
no JavaScript except the view counter, and draft changes don't go live until they
publish again. Add site settings for the address, the page title and
description used when the link is shared, and unpublish. Fire site_published.
```

**Done when:** Publish opens a real page at `/s/their-name`. Change the headline in the editor: the live page doesn't change until you publish again. Settings work.

```text
Now portfolio views. When a published page is opened, its small view counter
tells our server, and our server sends portfolio_viewed to the second PostHog
project, with the site, the referrer and any utm_source. Don't create a person
in PostHog for visitors. On the dashboard, show each site's views over the last
30 days and the top places visitors came from, read from PostHog's query API
with our personal API key on the server only. Cache the numbers for a few
minutes.
```

**Done when:** open the published page 3 times (directly, with `?utm_source=linkedin`, in a private window). Wait about a minute. Folio's dashboard shows 3 views with LinkedIn as a source.

**Check:**
- The published page loads no PostHog or Clerk script (DevTools → Network).
- `portfolio_viewed` lands in the **views** project, not the main one.
- The query API is called at most once every few minutes per site (limit: 240 requests a minute, 3 queries at a time).

---

## 2j. Billing

**Setup in Clerk:**
- Billing → enable, development gateway (or `npx clerk@latest enable billing --for users`).
- Subscription plans → Plans for Users → Free, and Pro at $9/month with the key **`pro`**.
- Optional: features on Pro ("200 AI edits", "No badge", "Full stats"), shown in the pricing table.

**Plan mode on.**

```text
Next step from the build order: billing. Add a pricing page with Clerk's pricing
table. Free users get 10 AI edits a month, hard-coded for now; count them per
user and month. Every AI request counts as one edit: a first draft, a template
fill or a chat edit. When they run out, show a paywall instead of running the
edit, and fire paywall_shown with the reason. Pro users get 200 edits, no "Made
with Folio" badge on their published page, and their full view history; free
users see the last 7 days. Read plans only from Clerk; the Pro plan's key is
pro. Fire checkout_started when they open checkout, and subscription_started
once when they become Pro, detected in the app, not with a webhook.
```

**Check the plan:** the edit count is in the database, but the plan is always read from Clerk. If it proposes a webhook, say no. If it copies "Unlock premium templates" from the prototype's upgrade dialog, ask it to remove it.

**Done when:** use up 10 AI edits, and the paywall appears. Upgrade with the test card (check Clerk's docs; usually `4242 4242 4242 4242`). Another AI edit works. The published page loses the badge. Folio's dashboard shows full history. PostHog has `paywall_shown` → `checkout_started` → `subscription_started`.

**Log:**
- Did Pro unlock without a refresh?
- How long did the badge take to disappear? (The owner's plan is read from Clerk on the server, cached.)

The script makes claims about both.

---

## 2k. Flag, experiment, survey

**Setup:** a second, **free** account (a `+clerk_test` email, code `424242`) with at least 3 AI edits used. Your main account is Pro now.

```text
Next step from the build order: flags, the experiment and the survey. Start with
the free limit. Use the PostHog MCP to create a feature flag called
free-ai-allowance, on for everyone, with the number 10 in its payload, and read
it on the server instead of the hard-coded 10. If PostHog can't be reached,
fall back to 10.
```

**Done when:** in PostHog, change the payload to 3. As the free account, one more AI edit shows the paywall. Set it back to 10.

**Check:**
- Could the MCP set the payload? If not, set it in PostHog's interface.
- How long did the change take to apply? Up to ~30 seconds is normal with local evaluation.

```text
Now an experiment. Use the PostHog MCP to create an experiment called
first-draft-model with two variants: strong (the current model) and fast (the
faster model). The goal is site_published. Launch it. Use the variant to pick
the model for the first draft from a prompt only (templates keep the faster
model), and add the variant to site_generated and its LLM trace.
```

**Done when:** PostHog → Experiments shows `first-draft-model`, **launched**, with two variants and the goal `site_published`. New first drafts carry the variant.

```text
Last, a survey. Use the PostHog MCP to create a one-question survey that appears
in the editor right after a portfolio build finishes: "How close is this to
what you had in mind?" on a 1 to 5 scale. Show it once per person. Trigger it
from the browser, because PostHog's survey rules only see browser events.
```

**Done when:** build a new site from a prompt, and the survey appears in the editor when it finishes. Answer it; the answer shows in PostHog → Surveys. It doesn't show again for the same person.

---

## 2l. Deploy

**Prompt 1** (the Prisma MCP comes with the Prisma plugin; sign in when asked)

```text
Last step from the build order: deploy. Use the Prisma MCP to create a separate
production database. Make sure .env.example lists every variable production
needs, migrations run on deploy, and every event sends environment prod only on
the production deployment, not on preview deployments.
```

Commit, pull request, CodeRabbit, merge.

**Deep Scan:** CodeRabbit → Secure → Run deep scan → the Folio repo → full scan. This uses **1 of the 3 scans**, so only run it once the code is final.
- **Log:** the estimate, how long it took, and what it found.
- **If it finds something real:** try "Fix with CodeRabbit" and check the pull request it opens.

**Prompt 2**

```text
Now ship it with the Vercel CLI. Add every variable from .env.example to the
Vercel project for production, using the production database URL, not the dev
one. Skip any that Vercel already has, like the Blob token. Connect the project
to our GitHub repo so every merged pull request deploys, then deploy to
production.
```

**Done when:** the `folio-….vercel.app` address works. On the live site: prompt, sign up, build, publish. PostHog live events, filtered to `environment = prod`, shows the whole funnel. Then merge a small pull request and check that Vercel deploys it automatically.

**Check:**
- Clerk's small "development mode" notice on the live site. That's expected; Clerk production needs your own domain.
- A preview deployment (from a pull request) sends `environment: dev`, not `prod`.
- Uploads work in production.

**This is the live URL to send Adrian.**

---

## 3. AI users

Only after the app is live and works end to end.

**Plan mode on.**

```text
Build an AI-user runner in swarm/, outside the app. Use Playwright so each AI
user is a real browser on the live site. Each user gets a persona from the fast
Claude model, which writes their prompt, their edit requests and their survey
answer. They sign up with a +clerk_test email and the 424242 code, using Clerk's
testing tokens. Mix these behaviors: publish in the first session, tinker and
leave without publishing, give up early, hit the AI limit and upgrade with the
test card, hit the limit and leave, come back for a second session. Visit some
published portfolios with different referrers. The app marks any +clerk_test
account as simulated. Never send events to PostHog directly; everything must
come from the app. Add a limit on users, a budget, and a 5-user pilot that
reports the cost per user.
```

**Pilot:** run 5 users. Note the cost per user.

**Full run:** about 50 users. Stay under Clerk development mode's 100-user limit, counting your own test accounts.

**Check after the pilot and the full run:**
- Prisma console usage: the free plan caps at 200k operations a month, and the database stops answering if you hit it.
- Anthropic spend.
- Session replays exist for AI users.
- Every AI-user event has `simulated: true`.

---

## 4. After the full run: send me the data

The scripts for reading the data (chunk 4) and the fix (chunk 5) have [brackets] that must come from the real results. Send:

1. The funnel `prompt_submitted → signed_up → site_generated → site_edited → site_published`, with the numbers, plus the same split by `start` (prompt vs. template)
2. The biggest drop-off and 2–3 replays that show why (links or notes)
3. The top errors from Error tracking, and how many users each hit
4. LLM analytics: cost per user, cost per first draft, strong vs. fast model
5. The money funnel `paywall_shown → checkout_started → subscription_started`
6. The experiment results and the survey scores split by variant
7. Prisma usage and total Anthropic cost for the run

---

## Build log (fill in as you go)

| Step | Prompt changed? (how) | What Claude added that wasn't asked | Problems and fixes | Time |
|---|---|---|---|---|
| 1 Plan | | | | |
| 2a PostHog | | | | |
| 2b Landing | | | | |
| 2c Accounts | | | | |
| 2d Safety | | | | |
| 2e Editor | | | | |
| 2f AI | | | | |
| 2g Templates | | | | |
| 2h Saving | | | | |
| 2i Publishing | | | | |
| 2j Billing | | | | |
| 2k Flags | | | | |
| 2l Deploy | | | | |
| 3 AI users | | | | |

Things the scripts depend on, to note here:
- Claude's original build order
- Did the templates follow the screenshots or Folio's colors?
- Did Pro unlock without a refresh? How long did the badge take to disappear?
- Could the PostHog MCP set the flag payload?
- Did the survey trigger?
- Did `vercel git connect` work?
- Prisma ORM version
- Model IDs used
- Cost of one full build
- AI-user cost per user
