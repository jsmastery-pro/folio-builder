<div align="center">
  <br />
    <!-- TODO: replace with the project banner and the video link -->
    <a href="https://www.youtube.com/@javascriptmastery/videos" target="_blank">
      <img src="https://placehold.co/1200x400/0a0a0a/ffffff/png?text=Folio+%7C+Project+Banner&font=montserrat" alt="Project Banner">
    </a>
  <br />

  <div>
    <img src="https://img.shields.io/badge/-Next.js-black?style=for-the-badge&logoColor=white&logo=nextdotjs&color=000000" alt="next.js" />
    <img src="https://img.shields.io/badge/-TypeScript-black?style=for-the-badge&logoColor=white&logo=typescript&color=3178C6" alt="typescript" />
    <img src="https://img.shields.io/badge/-Tailwind_CSS-black?style=for-the-badge&logoColor=white&logo=tailwindcss&color=06B6D4" alt="tailwindcss" />
    <br />
    <img src="https://img.shields.io/badge/-Clerk-black?style=for-the-badge&logoColor=white&logo=clerk&color=6C47FF" alt="clerk" />
    <img src="https://img.shields.io/badge/-Prisma-black?style=for-the-badge&logoColor=white&logo=prisma&color=2D3748" alt="prisma" />
    <img src="https://img.shields.io/badge/-PostHog-black?style=for-the-badge&logoColor=white&logo=posthog&color=F54E00" alt="posthog" />
    <img src="https://img.shields.io/badge/-OpenAI-black?style=for-the-badge&logoColor=white&logo=openai&color=412991" alt="openai" />
    <img src="https://img.shields.io/badge/-Vercel-black?style=for-the-badge&logoColor=white&logo=vercel&color=000000" alt="vercel" />
  </div>

  <h3 align="center">Folio | AI Website & Portfolio Builder</h3>

   <div align="center">
     Build this project step by step with our detailed tutorial on <a href="https://www.youtube.com/@javascriptmastery/videos" target="_blank"><b>JavaScript Mastery</b></a> YouTube. Join the JSM family!
    </div>
</div>

## 📋 <a name="table">Table of Contents</a>

1. ✨ [Introduction](#introduction)
2. ⚙️ [Tech Stack](#tech-stack)
3. 🔋 [Features](#features)
4. 🤸 [Quick Start](#quick-start)
5. 🤖 [AI Users](#ai-users)
6. 🔗 [Assets](#links)
7. 🚀 [More](#more)

## 🚨 Tutorial

This repository contains the code corresponding to an in-depth tutorial available on our YouTube channel, <a href="https://www.youtube.com/@javascriptmastery/videos" target="_blank"><b>JavaScript Mastery</b></a>.

If you prefer visual learning, this is the perfect resource for you. Follow our tutorial to learn how to build projects like these step-by-step in a beginner-friendly manner!

<!-- TODO: replace with the video thumbnail and the video link -->
<a href="https://www.youtube.com/@javascriptmastery/videos" target="_blank"><img src="https://placehold.co/1200x675/0a0a0a/ffffff/png?text=Video+Thumbnail&font=montserrat" alt="Video Thumbnail" /></a>

## <a name="introduction">✨ Introduction</a>

Folio turns a resume, or a few lines about yourself, into a designed one-page website. You describe who you are and an AI agent writes the page live, section by section, right in front of you. Then you edit it by hand or just ask for changes, and one click publishes it at `/s/your-name`. Start from a blank prompt or pick one of three templates (a personal site, a product launch, a local business) and let the AI rewrite it for you.

Under the hood, Folio is built like a real product with paying users. The editor and the AI change a site through the same small set of functions, and every change is cleaned before it's saved, so published pages never run untrusted code. Plans and limits come from Clerk Billing, every AI call is traced in PostHog with its tokens and cost, and a feature flag, an experiment and a survey decide how the product grows. Published pages are rendered on the server and load no JavaScript except a tiny view counter.

The repo also ships an AI-user runner: AI agents that sign up, build, publish and pay (or don't) on the live site in real browsers, so you can see how the product behaves before real users arrive.

<!-- TODO: replace with a screenshot of the editor -->
<img src="https://placehold.co/1200x700/0a0a0a/ffffff/png?text=Folio+Editor+Screenshot&font=montserrat" alt="Folio editor" />

If you're getting started and need assistance or face any bugs, join our active Discord community with over **50k+** members. It's a place where people help each other out.

<a href="https://discord.com/invite/n6EdbFJ" target="_blank"><img src="https://github.com/sujatagunale/EasyRead/assets/151519281/618f4872-1e10-42da-8213-1d69e486d02e" /></a>

## <a name="tech-stack">⚙️ Tech Stack</a>

- **[Next.js 16](https://nextjs.org)** is a full-stack React framework. Folio uses the App Router, Server Actions, Cache Components and route handlers that stream the AI build into the editor.

- **[TypeScript](https://www.typescriptlang.org)** keeps the whole app in strict mode, from the site format to every analytics event.

- **[Tailwind CSS v4](https://tailwindcss.com)** styles the app and the generated sites. Section HTML uses Tailwind classes and the theme's colors and fonts.

- **[Clerk](https://clerk.com)** handles sign-up and sign-in (email, Google, GitHub) and Clerk Billing runs the Free and Pro plans, checkout and plan checks.

- **[Prisma ORM](https://www.prisma.io) with [Prisma Postgres](https://www.prisma.io/postgres)** stores sites, drafts, published versions and AI usage, with typed queries and migrations.

- **[PostHog](https://posthog.com)** covers product analytics, session replay, error tracking, LLM analytics, feature flags, an A/B experiment and an in-app survey, all from one typed events file.

- **[OpenAI](https://platform.openai.com)** models write the design brief, each section, chat edits and template fills, with structured outputs.

- **[Vercel Blob](https://vercel.com/docs/vercel-blob)** stores uploaded profile and project images, and **[Vercel](https://vercel.com)** hosts the app.

- **[Playwright](https://playwright.dev)** drives the real browsers of the AI-user runner.

## <a name="features">🔋 Features</a>

👉 **Prompt to page**: Describe yourself or paste a resume. The AI writes a design brief, then builds the page one section at a time, streaming each section into the editor as soon as it's ready.

👉 **Templates**: Three built-in templates, each with its own structure. Pick one, describe yourself, your product or your business, and the AI rewrites the content while keeping the design.

👉 **Visual editor**: Click to select, double-click to edit text, and use the floating toolbar to link, hide, duplicate or delete. Preview at desktop or phone width, with undo for every change.

👉 **Chat edits**: Ask the agent for changes in plain words. Select something first and the request applies only to it. Every AI change shows up as a card with its own Undo button.

👉 **Restyle in one place**: Change the accent color, font pairing, corners and light or dark mode, or let the AI restyle the whole page. Show, hide, reorder and add sections by describing them.

👉 **Safe by design**: Every change is cleaned before it's saved. No scripts, event handlers, iframes or forms, and images only from our own storage or Unsplash and Pexels.

👉 **One-click publishing**: Pages go live at `/s/your-name`, rendered on the server and fast on a phone, with link previews from your own share title and description.

👉 **Dashboard and visitor stats**: See every site, its status, views over time and where visitors come from.

👉 **Plans and paywall**: Free and Pro plans from Clerk Billing. When the AI edits run out, a paywall replaces the AI action. Editing by hand is always free.

👉 **Analytics, flags and experiments**: Typed PostHog events, a flag that sets the Free allowance, an experiment on which model writes the first draft, a survey after the first build, session replay and error tracking.

👉 **AI users**: A runner that sends AI personas through the live site in real browsers and checks that their events reached PostHog.

And many more, including code architecture and reusability.

## <a name="quick-start">🤸 Quick Start</a>

Follow these steps to set up the project locally on your machine.

**Prerequisites**

Make sure you have the following installed on your machine:

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/en) (version 24)
- [pnpm](https://pnpm.io/) (Package Manager)

**Cloning the Repository**

```bash
git clone https://github.com/jsmastery-pro/folio-builder.git
cd folio-builder
```

**Installation**

Install the project dependencies using pnpm:

```bash
pnpm install
```

**Set Up Environment Variables**

Create a new file named `.env.local` in the root of your project and add the following content (`.env.example` has the same list with notes):

```env
# POSTHOG
NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
POSTHOG_PROJECT_ID=
POSTHOG_PERSONAL_API_KEY=

# CLERK
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# OPENAI
OPENAI_API_KEY=

# PRISMA POSTGRES
DATABASE_URL=

# VERCEL BLOB
BLOB_READ_WRITE_TOKEN=
NEXT_PUBLIC_BLOB_HOST=
```

Replace the placeholder values with your real credentials. You can get these by signing up at: [**PostHog**](https://posthog.com), [**Clerk**](https://clerk.com), [**OpenAI**](https://platform.openai.com), [**Prisma**](https://www.prisma.io/postgres) and [**Vercel**](https://vercel.com).

**Set Up the Services**

- **Database**: create the tables with `pnpm db:migrate`.
- **Clerk Billing**: enable Billing in the Clerk dashboard and add a user plan with the key `pro` ($9/month).
- **PostHog** (optional): add a `free-ai-allowance` flag whose payload is the Free plan's AI edits a month, and a `first-draft-model` experiment with `strong` and `fast` variants. Without them, Free gets 10 edits and every first draft uses the stronger model.

**Running the Project**

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the project.

## <a name="ai-users">🤖 AI Users</a>

The `swarm/` folder holds the AI-user runner. It sits outside the app and reads the same `.env.local`. Each AI user gets a persona, opens the site in a real Chrome browser with `?swarm=<persona>` (so every event it sends is marked as simulated), signs up with a Clerk test email, and decides for itself whether to publish, give up or upgrade.

```bash
pnpm exec playwright install chromium
SWARM_BASE_URL=http://localhost:3000 pnpm swarm --pilot   # 5 users, then checks PostHog
pnpm swarm:cleanup --yes                                  # deletes the test users and their sites
```

Point `SWARM_BASE_URL` at your own deployment, never someone else's. See [`swarm/README.md`](swarm/README.md) for the user limit, the budget and every option.

## <a name="links">🔗 Assets</a>

Assets and snippets used in the project can be found in the **[video kit](https://jsmastery.com/video-kit)**.

<!-- TODO: replace with the video kit banner and link -->
<a href="https://jsmastery.com/video-kit" target="_blank">
  <img src="https://placehold.co/1200x300/0a0a0a/ffffff/png?text=Video+Kit+Banner&font=montserrat" alt="Video Kit Banner">
</a>

## <a name="more">🚀 More</a>

**Advance your skills with our Pro Course**

Enjoyed creating this project? Dive deeper into our PRO courses for a richer learning adventure. They're packed with detailed explanations, cool features, and exercises to boost your skills. Give it a go!

<!-- TODO: replace with the Pro course banner -->
<a href="https://jsmastery.com" target="_blank">
  <img src="https://placehold.co/1200x400/0a0a0a/ffffff/png?text=JS+Mastery+Pro+Courses&font=montserrat" alt="Pro Courses Banner">
</a>
