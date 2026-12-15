# AI users

AI users try Folio the way people would, on your dev server (`http://localhost:3000`) or on your own deployment with `SWARM_BASE_URL`. This folder is not part of the app.

Each AI user is a real Chrome browser (Playwright). It looks like normal Chrome, because PostHog ignores browsers it takes for bots. The fast OpenAI model (`gpt-6.1-terra`) does two jobs:

- It writes the user's persona: who they are, what they want, how patient they are and how they feel about paying.
- It drives the browser. Each step it gets a snapshot of the page (with iframes, so Stripe's card fields too) and a small screenshot, and picks one action. It decides everything itself: signing up, writing, editing, publishing, paying, coming back, or leaving.

Every user arrives with `?swarm=<persona type>`. The app then marks all their events `simulated` and adds the persona type (see `docs/spec.md`). The runner never sends anything to PostHog itself, and its own model calls aren't traced.

## Run

From the project folder, with `.env.local` in place:

```sh
pnpm swarm --pilot            # 5 users, then a PostHog check and the cost per user
pnpm swarm --users 20         # more users (at most SWARM_MAX_USERS, default 50)
pnpm swarm --users 20 --budget 15 --concurrency 4 --check
pnpm swarm:cleanup            # list the AI users; add --yes to delete them and their sites
pnpm swarm:cleanup --run 261213140512 --yes   # only one run's users
pnpm swarm:types              # type-check this folder
```

`SWARM_BASE_URL` picks the site, `http://localhost:3000` by default. Only point it at a deployment you own: the users sign up there and its AI requests cost its owner. `SWARM_HEADED=1` shows the browsers. Every run writes `swarm/runs/<run id>/`, which git ignores. It holds `report.md`, `report.json` and one step log per user.

## What a user does

1. A persona, from a persona type that the runner rotates. The model is asked to make each persona clearly different from the others in the run.
2. A first visit. It comes from a random source: direct, Google, LinkedIn, Reddit or a newsletter `utm_source`.
3. The user signs up, if they decide to, with `folio-swarm+clerk_test_<run>_<n>@example.com` and the code 424242. Clerk's testing token gets the browser past bot protection. They pay with Stripe's test card only if they decide to.
4. When they end the visit, they say whether they'd come back. If they would, and they signed up, a second visit starts 1–2 minutes later in a fresh browser.
5. If a published link opens, 1–3 visitors open it, from LinkedIn, GitHub, X, an email `utm_source` or directly, with `?swarm=visitor`.

## The report

Each user's report says what they tried and why they stopped, in their own words. Everything else in it is checked, not taken from the model's word:

- **Signed up:** a Clerk user exists for the email.
- **Sites and AI edits:** read from the database.
- **Published:** counts only if the `/s/` link opens. It's fetched without a browser, so checking it doesn't count as a view.
- **Pro:** the app recorded the subscription.

The report lists where the user's belief and the checks disagree.

## Limits

- **Users:** `--users` can't be more than `SWARM_MAX_USERS` (default 50).
- **Budget:** `--budget` dollars, default `SWARM_BUDGET_USD` or 10. It counts the runner's model calls exactly, from token usage, plus an estimate for each AI request the app makes: $0.07 a first draft, $0.02 an edit. No new user starts once the average user no longer fits in what's left, and sessions stop at their next step when the money runs out.
- **Sessions:** 70 actions or 15 minutes, whichever comes first.
- Ctrl+C stops starting new users; press it twice to quit at once.

## The pilot check

After the users, `--pilot` (or `--check`) waits for PostHog to ingest, up to 10 minutes, then checks with the query API, read only:

- every event from the AI users' people is `simulated` with a `persona_type`;
- the experiment variants of first drafts;
- survey answers;
- session replays;
- the visitors' `site_viewed`.

It then reports the cost per user: the runner's calls plus the app's own `$ai_generation` cost for that user, and an estimate for 50 users.
