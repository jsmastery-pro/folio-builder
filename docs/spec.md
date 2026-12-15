# Folio spec

Folio turns a resume or a few lines about yourself into a designed one-page portfolio. An AI writes it live, section by section; you edit it by hand or by asking; one click publishes it at `/s/your-name`.

Visual source of truth: `docs/prototype/index.html` (landing) and `docs/prototype/editor.html` (editor). Rules: `CLAUDE.md`.

## Who it's for

Developers, designers and students who need a good portfolio today, not after a weekend of fiddling with a site builder. Most visitors will open their link on a phone, from LinkedIn or GitHub.

**The one flow that matters:** describe yourself → the AI builds the page live → edit → publish → share.

## Features

**Landing page** (`/`). Hero with the prompt box (textarea, example chips Developer / Designer / Student, an "Add GitHub" button that appends a GitHub line), features bento, pricing, FAQ, final CTA. Submitting keeps the prompt in the browser and sends the visitor to `/sign-up`.

**Accounts.** Clerk sign-up and sign-in (email, Google, GitHub), styled like the prototype. Everything except `/`, `/pricing` and `/s/*` needs an account. After sign-up, the prompt typed on the landing page is picked up and the build starts from it.

**AI build.** From a prompt, the AI first writes a design brief (who the person is, a visual direction, the sections they need), then writes one section at a time. Each section streams into the editor as soon as it's ready, through the site functions. Uses the stronger model.

**Templates.** Three built-in templates, one per kind of site (a product launch, a personal site, a local business), each with a different structure (not just colors), as an optional starting point. The user picks one and describes their product, themselves or their business (or pastes a resume); the AI rewrites the template's content for them and keeps its design. Uses the faster model.

**Editor** (`/editor/[siteId]`), as in the prototype:
- Left: agent chat with suggestion chips. Each AI change shows a change card with an Undo button. If something is selected on the page, the request applies only to it.
- Center: the page at desktop or phone width. Click to select, double-click to edit text, floating toolbar for the selection (edit, link, hide, duplicate, delete, ask AI).
- Right: **Look** tab (restyle with AI, accent color, font pairing, corners, light/dark) and **Sections** tab (show, hide, reorder, add a section by describing it).
- Top: undo, AI edits left, preview, publish.

**Images.** Profile photo and project images uploaded to our Vercel Blob store. Images only, up to 4 MB. Templates use free stock photos linked directly from Unsplash (Pexels is allowed too); the user replaces them with their own.

**Publishing.** Publish copies the draft into the published version at `/s/[slug]`. Published pages are rendered on the server from the published version only and load no JavaScript except a tiny view counter. Draft edits don't go live until the next publish. Free pages show a "Made with Folio" badge.

**Dashboard** (`/dashboard`). The user's sites, each with status, views over the last 30 days (7 on Free) and top sources.

**Site settings.** Address (slug), share title and description (used for link previews), unpublish, delete.

**Plans** (from Clerk Billing; plan key `pro`):

| | Free | Pro, $9/month |
|---|---|---|
| AI edits per month | 10 | 200 |
| "Made with Folio" badge | yes | no |
| Visitor stats | last 7 days | full history, by source |

An AI edit is any AI request: a first draft, a template fill, a chat edit, a restyle, an added section. Editing by hand is always free and unlimited. When the edits run out, a paywall replaces the AI action.

## Site format

A site is:
- `sections`: an ordered list of `{ id, name, html, hidden }`. Section HTML uses Tailwind classes and the theme's CSS variables for color and fonts.
- `theme`: accent, background, surface, text and muted colors; display and body fonts; corners (sharp, soft, round); mode (light, dark).
- `page`: name, slug, share title, share description.

**Site functions** are the only way to change a site, for the editor and the AI alike: `updateSection`, `insertSection`, `removeSection`, `moveSection`, `setSectionHidden`, `setTheme`, `setPageInfo`. Each one runs `sanitize()` and returns the new site plus an undo entry.

**Safety (`sanitize()`).**
- Strips `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>` and form fields, `<style>`, `<link>`, `<meta>`, and every `on*` attribute.
- Links must be `http(s)`, `mailto:` or `#section` anchors. `javascript:`, `data:` and other schemes are removed.
- `<img src>` must point at our Blob store host, or at Unsplash or Pexels for free stock photos. Other hosts are dropped.
- Inline styles are limited to a small allowlist (colors via theme variables, no `url()`).

## Analytics

All events are defined in one typed file (`lib/analytics/events.ts`) with a browser helper and a server helper. Nothing sends an event by typing its name elsewhere. Every event carries `environment` (`dev` or `prod`) and `simulated` (true for `+clerk_test` accounts and AI users). AI users open any page with `?swarm=<persona type>`: a `folio_swarm` cookie remembers it for 30 days, and every event from that browser, from the browser or our server, before or after sign-up, published-site views included, is simulated and carries `persona_type`.

**Funnel:** `prompt_submitted` → `signed_up` → `site_generated` → `site_edited` → `site_published`.

| Event | Properties |
|---|---|
| `prompt_submitted` | `used_example`, `prompt_length` |
| `signed_up` | `had_waiting_prompt` |
| `site_generated` | `site_id`, `start` (prompt, template), `template`, `model`, `first_draft_model` (strong, fast; prompt drafts only), `sections`, `duration_ms` |
| `site_build_finished` | `site_id`, `start`. Sent from the browser when a build finishes in the editor; triggers the build survey |
| `site_edited` | `site_id`, `kind` (text, style, theme, section, image, link) |
| `ai_edit_applied` | `site_id`, `scope` (page, selection), `model`, `tools` |
| `site_published` | `site_id`, `first_publish` |
| `paywall_shown` | `reason` (ai_limit, badge, stats) |
| `checkout_started` | `source` |
| `subscription_started` | `plan` |

`site_viewed` (`site_id`, `referrer`, `utm_source`) is sent by our server to the **same** PostHog project, without creating a person for the visitor.

**Flag:** `free-ai-allowance`, on for everyone, payload = the free monthly limit (fallback 10).
**Experiment:** `first-draft-model`, variants `strong` and `fast`, goal `site_published`. Only first drafts from a prompt.
**Survey:** one question in the editor after the first build: "How close is this to what you had in mind?" (1–5), once per person.

Also: PostHog error tracking (browser and server), session replay, and LLM analytics on every model call (tokens, cost, latency).

## Out of scope

Custom domains, multiple pages per site, forms on portfolios, teams. Also deferred: PDF resume upload and reading GitHub repos (the prompt takes pasted text and a GitHub link only).

## Build order

Each step ends with something visible in the browser.

1. **PostHog and the events file.** Typed events, browser and server helpers, error tracking. *See:* `$pageview` live in PostHog.
2. **Landing page.** From the prototype, with shared tokens. *See:* the page, and `prompt_submitted` on submit.
3. **Accounts (Clerk).** Sign-up, protected routes, the waiting prompt on a "your portfolio is coming" page. *See:* sign up and see your prompt.
4. **Site format and safety layer.** Types, `sanitize()`, site functions, renderer, tests, a dev page with a sample portfolio. *See:* the sample renders.
5. **Editor.** Hand editing on the sample portfolio. *See:* click, edit, undo, phone preview.
6. **AI build and chat edits.** Brief, then sections streamed in; chat edits with undo; LLM tracing. *See:* a portfolio builds live.
7. **Templates.** Three templates and the template start. *See:* pick one and it fills with your story.
8. **Saving (Prisma) and image uploads (Vercel Blob).** Sites per user, autosave, version history, dashboard, uploads. *See:* reload and your edits and photo are there.
9. **Publishing and portfolio views.** `/s/[slug]`, settings, view counter, dashboard stats. *See:* your live page and its views.
10. **Billing.** Pricing table, AI edit limits, paywall, badge, stats window. *See:* run out, upgrade, keep going.
11. **Flag, experiment, survey.** *See:* change the flag and the limit changes.
12. **Deploy.** Production database, env vars, Vercel. *See:* the live URL.
