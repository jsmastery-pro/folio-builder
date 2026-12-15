import { describe, expect, it } from "vitest";

import {
  applyChange,
  changesBetween,
  insertSection,
  moveSection,
  parseSite,
  removeSection,
  setPageInfo,
  setSectionHidden,
  setTheme,
  SiteError,
  updateSection,
} from "./functions";
import { SAMPLE_SITE } from "./sample";
import { TEMPLATES } from "./templates";
import type { Site } from "./types";

const opts = { imageHosts: ["abc123.public.blob.vercel-storage.com"] };
// Sites are always stored cleaned, so the tests start from a cleaned one.
const site: Site = parseSite(SAMPLE_SITE, opts);
const names = (s: Site) => s.sections.map((section) => section.name);

/** Applying the undo entry gives back the site exactly as it was. */
function expectUndoRestores(before: Site, result: { site: Site; undo: unknown }) {
  expect(applyChange(result.site, result.undo, opts).site).toEqual(before);
}

describe("site functions", () => {
  it("updateSection cleans the HTML, and undo restores it", () => {
    const result = updateSection(
      site,
      { id: "intro0001", html: '<h1 onclick="alert(1)">Hi</h1><script>alert(1)</script>' },
      opts,
    );
    expect(result.site.sections[0].html).toBe("<h1>Hi</h1>");
    expect(result.label).toBe("Edited Intro");
    expect(site.sections[0].html).not.toBe("<h1>Hi</h1>"); // the input site is untouched
    expectUndoRestores(site, result);
  });

  it("insertSection adds a cleaned section where asked, and undo removes it", () => {
    const result = insertSection(
      site,
      { index: 1, section: { name: "Quote", html: '<p>Hi</p><iframe src="https://x.test"></iframe>' } },
      opts,
    );
    expect(names(result.site)).toEqual(["Intro", "Quote", "Highlights", "Work", "Experience", "Skills", "Contact"]);
    expect(result.site.sections[1].html).toBe("<p>Hi</p>");
    expect(result.site.sections[1].id).toMatch(/^[a-z0-9]{10}$/);
    expectUndoRestores(site, result);
  });

  it("removeSection removes it, and undo puts it back in the same place", () => {
    const result = removeSection(site, { id: "work00001" });
    expect(names(result.site)).not.toContain("Work");
    expectUndoRestores(site, result);
  });

  it("moveSection moves it, and undo moves it back", () => {
    const result = moveSection(site, { id: "contact001", toIndex: 0 });
    expect(names(result.site)[0]).toBe("Contact");
    expectUndoRestores(site, result);
  });

  it("setSectionHidden hides it, and undo shows it", () => {
    const result = setSectionHidden(site, { id: "skills0001", hidden: true });
    expect(result.site.sections.find((s) => s.id === "skills0001")?.hidden).toBe(true);
    expect(result.label).toBe("Hid Skills");
    expectUndoRestores(site, result);
  });

  it("setTheme merges a partial theme, and undo restores the old one", () => {
    const result = setTheme(site, { theme: { colors: { accent: "#3047F0" }, corners: "sharp" } });
    expect(result.site.theme.colors.accent).toBe("#3047f0");
    expect(result.site.theme.colors.bg).toBe(site.theme.colors.bg);
    expect(result.site.theme.corners).toBe("sharp");
    expectUndoRestores(site, result);
  });

  it("setPageInfo changes page details, and undo restores them", () => {
    const result = setPageInfo(site, { page: { slug: "ana" } });
    expect(result.site.page.slug).toBe("ana");
    expectUndoRestores(site, result);
  });

  it("applyChange accepts any change as data", () => {
    const result = applyChange(site, { type: "setSectionHidden", id: "intro0001", hidden: true });
    expect(result.site.sections[0].hidden).toBe(true);
  });
});

describe("site functions refuse bad input", () => {
  it.each([
    [{ type: "updateSection", id: "missing99", html: "<p>x</p>" }, /no section/],
    [{ type: "deleteEverything" }, /./],
    [{ type: "setTheme", theme: { colors: { accent: "red" } } }, /hex/],
    [{ type: "setTheme", theme: { fonts: { display: "Comic Sans MS" } } }, /./],
    [{ type: "setPageInfo", page: { slug: "-Bad Slug-" } }, /Addresses/],
    [{ type: "insertSection", section: { name: "", html: "<p>x</p>" } }, /./],
    [{ type: "insertSection", section: { id: "intro0001", name: "Again", html: "" } }, /already exists/],
    [{ type: "updateSection", id: "intro0001", html: "x".repeat(40_001) }, /./],
  ])("%j", (change, message) => {
    expect(() => applyChange(site, change, opts)).toThrow(SiteError);
    expect(() => applyChange(site, change, opts)).toThrow(message);
  });

  it("refuses more than 24 sections", () => {
    let current = site;
    for (let i = current.sections.length; i < 24; i++) {
      current = insertSection(current, { section: { name: `S${i}`, html: "" } }).site;
    }
    expect(() => insertSection(current, { section: { name: "One too many", html: "" } })).toThrow(/at most 24/);
  });
});

describe("parseSite", () => {
  it("cleaning twice changes nothing (undo re-applies stored HTML)", () => {
    expect(parseSite(site, opts)).toEqual(site);
  });

  it("cleans every section of a site that comes from outside", () => {
    const dirty = {
      ...site,
      sections: [{ ...site.sections[0], html: '<p onclick="x()">Hi</p><script>x()</script>' }],
    };
    expect(parseSite(dirty, opts).sections[0].html).toBe("<p>Hi</p>");
  });

  it("refuses a site with a bad theme", () => {
    expect(() => parseSite({ ...site, theme: { ...site.theme, mode: "neon" } })).toThrow(SiteError);
  });
});

describe("changesBetween", () => {
  const all = [site, ...TEMPLATES.map((t) => parseSite(t.site))];

  it.each(all.flatMap((a, i) => all.map((b, j) => [i, j, a, b] as const)))(
    "turns site %i into site %i with site functions only",
    (_i, _j, from, to) => {
      let next = from;
      for (const change of changesBetween(from, to)) next = applyChange(next, change).site;
      expect(next).toEqual(to);
    },
  );

  it("is empty for the same site, and small for a small edit", () => {
    expect(changesBetween(site, site)).toEqual([]);
    const moved = moveSection(setSectionHidden(site, { id: site.sections[1].id, hidden: true }).site, {
      id: site.sections[0].id,
      toIndex: 2,
    }).site;
    const back = changesBetween(moved, site);
    expect(back.length).toBeLessThanOrEqual(3);
    let next = moved;
    for (const change of back) next = applyChange(next, change).site;
    expect(next).toEqual(site);
  });
});
