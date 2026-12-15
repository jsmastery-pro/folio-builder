import { afterEach, describe, expect, it, vi } from "vitest";

import { appEnvironment, parsePersonaType, personaTypeFromCookies, simulation, swarmCookieHeader } from "./events";

describe("appEnvironment", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is prod only on Vercel's production deployments", () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    expect(appEnvironment()).toBe("prod");
  });

  it.each(["preview", "development", ""])("is dev when the Vercel environment is %j", (value) => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", value);
    expect(appEnvironment()).toBe("dev");
  });
});

describe("parsePersonaType", () => {
  it.each([
    ["job-seeker", "job-seeker"],
    [" Founder_2 ", "founder_2"],
  ])("accepts %j", (value, expected) => {
    expect(parsePersonaType(value)).toBe(expected);
  });

  it.each([null, undefined, "", "-lead", "a b", "x;y=1", "<script>", "a".repeat(41)])("refuses %j", (value) => {
    expect(parsePersonaType(value)).toBeNull();
  });
});

describe("personaTypeFromCookies", () => {
  it("finds the swarm cookie among others", () => {
    expect(personaTypeFromCookies("a=1; folio_swarm=job-seeker; b=2")).toBe("job-seeker");
  });

  it("ignores a missing or invalid cookie", () => {
    expect(personaTypeFromCookies("a=1")).toBeNull();
    expect(personaTypeFromCookies("folio_swarm=%3Cx%3E")).toBeNull();
    expect(personaTypeFromCookies(null)).toBeNull();
  });
});

describe("swarmCookieHeader", () => {
  it("is readable by the browser and Secure only on https", () => {
    expect(swarmCookieHeader("founder", true)).toBe("folio_swarm=founder; Path=/; Max-Age=2592000; SameSite=Lax; Secure");
    expect(swarmCookieHeader("founder", false)).not.toContain("Secure");
    expect(swarmCookieHeader("founder", true)).not.toContain("HttpOnly");
  });
});

describe("simulation", () => {
  it("marks AI users with their persona type", () => {
    expect(simulation("ana@example.com", "founder")).toEqual({ simulated: true, persona_type: "founder" });
  });

  it("marks +clerk_test accounts without a persona type", () => {
    expect(simulation("ana+clerk_test@example.com", null)).toEqual({ simulated: true });
  });

  it("leaves real users unmarked", () => {
    expect(simulation("ana@example.com", null)).toEqual({ simulated: false });
    expect(simulation(null, null)).toEqual({ simulated: false });
  });
});
