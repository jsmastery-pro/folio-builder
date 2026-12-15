import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { sectionAnchor } from "@/lib/site/render";
import { sanitize, STOCK_PHOTO_HOSTS } from "@/lib/site/sanitize";
import { TEMPLATES } from "@/lib/site/templates";

import { linkFixer, photoSwapper, protectMedia, restoreMedia, type PlannedSection } from "./fill";

describe("protecting images and icons during a template fill", () => {
  it.each(TEMPLATES)("gives back every photo and SVG of the $name template unchanged", ({ site }) => {
    for (const section of site.sections) {
      const { marked, media } = protectMedia(section.html);
      expect(marked).not.toContain("<svg");
      expect(marked).not.toContain("<img");
      expect(restoreMedia(marked, media)).toBe(section.html);
    }
  });

  it("drops markers the model made up, and accepts self-closing ones", () => {
    expect(restoreMedia('<p><i data-keep="0"/><i data-keep="7"></i></p>', ["<svg></svg>"])).toBe("<p><svg></svg></p>");
  });
});

describe("template photos during a fill", () => {
  const all = TEMPLATES.flatMap((t) => t.site.sections.map((s) => s.html)).join("");

  it("never keeps a photo of a person", () => {
    const html = photoSwapper(true)(all);
    expect(html).not.toMatch(/<img[^>]*alt="Portrait/);
    expect(html).toMatch(/<img/);
  });

  it("replaces every photo when they don't suit the page, with placeholders that survive cleaning", () => {
    const html = photoSwapper(false)(all);
    expect(html).not.toMatch(/<img/);
    const cleaned = sanitize(html, { imageHosts: [...STOCK_PHOTO_HOSTS] });
    expect(cleaned.match(/aria-label="Placeholder image"/g)?.length).toBe(all.match(/<img/g)?.length);
  });
});

describe("fixing same-page links after a fill plan", () => {
  const section = (templateName: string, name: string, keep = true) =>
    ({ id: "abcdef", templateName, name, keep, content: "", html: "", hidden: false }) as PlannedSection;
  const fix = linkFixer([section("Intro", "Intro"), section("Experience", "Education"), section("Timetable", "Timetable", false)]);

  it("follows a renamed section and removes links to a dropped one", () => {
    const html = '<nav><a href="#experience" class="x">Experience</a><a href="#timetable">Timetable</a><a href="https://example.com">Out</a></nav>';
    expect(fix(html)).toBe('<nav><a href="#education" class="x">Experience</a><a href="https://example.com">Out</a></nav>');
  });

  it("keeps links to sections that stayed", () => {
    expect(fix(`<a href="#${sectionAnchor("Intro")}">Top</a>`)).toBe('<a href="#intro">Top</a>');
  });
});

describe("the template picker", () => {
  it.each(TEMPLATES)("has a thumbnail for the $name template", ({ id }) => {
    expect(existsSync(`public/templates/${id}.jpg`)).toBe(true);
  });
});
