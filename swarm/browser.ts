import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { chromium, type Browser, type BrowserContext } from "playwright";

/**
 * A browser PostHog doesn't take for a bot: posthog-js drops events from user agents
 * like "HeadlessChrome" and from `navigator.webdriver`. So: a normal Chrome user
 * agent and client hints, no automation flag, a real window size, locale and time zone.
 */
const CHROME_VERSION = "146";
const USER_AGENT = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_VERSION}.0.0.0 Safari/537.36`;
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1280, height: 800 },
];

let browser: Browser | undefined;

export async function launchBrowser(): Promise<Browser> {
  browser ??= await chromium.launch({
    headless: process.env.SWARM_HEADED !== "1",
    args: ["--disable-blink-features=AutomationControlled"],
  });
  return browser;
}

export async function closeBrowser(): Promise<void> {
  await browser?.close().catch(() => {});
  browser = undefined;
}

/** A fresh browser profile, like a different person's (or a different device's) Chrome. */
export async function newHumanContext(): Promise<BrowserContext> {
  const b = await launchBrowser();
  const context = await b.newContext({
    userAgent: USER_AGENT,
    viewport: VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)],
    locale: "en-US",
    timezoneId: "Europe/Lisbon",
  });
  await context.addInitScript((version) => {
    const brands = [
      { brand: "Chromium", version },
      { brand: "Google Chrome", version },
      { brand: "Not/A)Brand", version: "24" },
    ];
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    Object.defineProperty(Navigator.prototype, "userAgentData", {
      get: () => ({ brands, mobile: false, platform: "Windows", getHighEntropyValues: async () => ({ brands, platform: "Windows" }) }),
    });
  }, CHROME_VERSION);
  // Clerk's testing token: lets automated browsers past Clerk's bot protection on sign-up and sign-in.
  await setupClerkTestingToken({ context });
  return context;
}
