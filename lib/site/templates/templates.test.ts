import { describe, expect, it } from "vitest";

import { fitHeadingsForPhones } from "@/lib/ai/fit";

import { buildSiteCss } from "../css";
import { parseSite } from "../functions";
import { sectionAnchor } from "../render";
import { sanitize, STOCK_PHOTO_HOSTS } from "../sanitize";

import { TEMPLATES } from ".";

const decode = (value: string) =>
  value.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");

/** Every tag with its attributes, plus the text, so two HTML strings can be compared after cleaning. */
function signature(html: string) {
  const tags = [...html.matchAll(/<([a-zA-Z][\w-]*)([^>]*?)\/?>/g)].map(([, tag, attrs]) => {
    const pairs = [...attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)]
      .map(([, name, value]) => `${name.toLowerCase()}=${decode(value ?? "")}`)
      .sort();
    return `${tag.toLowerCase()} ${pairs.join(" ")}`;
  });
  const text = decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
  return { tags, text };
}

describe.each(TEMPLATES)("the $name template", (template) => {
  const site = template.site;

  it("is a valid site", () => {
    expect(() => parseSite(site, { imageHosts: [...STOCK_PHOTO_HOSTS] })).not.toThrow();
  });

  it("loses nothing when it's cleaned", () => {
    for (const section of site.sections) {
      expect(signature(sanitize(section.html, { imageHosts: [...STOCK_PHOTO_HOSTS] })), section.name).toEqual(signature(section.html));
    }
  });

  it("links only to its own sections, and has a menu", () => {
    const anchors = new Set(site.sections.map((s) => sectionAnchor(s.name)));
    const links = site.sections.flatMap((s) => [...s.html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]));
    expect(links.length).toBeGreaterThanOrEqual(site.sections.length - 1);
    for (const link of links) expect(anchors, `#${link}`).toContain(link);
  });

  it("has headings that already fit a phone", () => {
    for (const section of site.sections) {
      expect(fitHeadingsForPhones(section.html, site.theme.fonts.display), section.name).toBe(section.html);
    }
  });

  it("uses only theme colors", () => {
    const html = site.sections.map((s) => s.html).join("");
    expect(html).not.toMatch(/\b(?:bg|text|border|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)\b/);
  });

  it("gets CSS for its classes", async () => {
    const css = await buildSiteCss(site);
    expect(css).toContain(".bg-accent");
    expect(css.length).toBeGreaterThan(5000);
  });
});

describe("the templates", () => {
  it("each have a different structure", () => {
    const shapes = TEMPLATES.map((t) => t.site.sections.map((s) => s.name).join("/") + t.site.theme.fonts.display);
    expect(new Set(shapes).size).toBe(TEMPLATES.length);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });
});
