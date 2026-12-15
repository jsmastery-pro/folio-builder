import { describe, expect, it } from "vitest";

import { buildSiteCss, classNamesIn } from "./css";
import { setSectionHidden, updateSection } from "./functions";
import { renderSiteDocument, sectionAnchor } from "./render";
import { SAMPLE_SITE } from "./sample";

describe("buildSiteCss", () => {
  it("makes CSS for the classes the site uses, mapped to the theme", async () => {
    const css = await buildSiteCss(SAMPLE_SITE);
    expect(css).toContain(".bg-accent");
    expect(css).toContain("var(--site-accent)");
    expect(css).toContain(".md\\:grid-cols-3");
    expect(css).toContain("var(--site-font-display)");
    expect(css).not.toContain(".bg-red-500");
  });

  it("never outputs url(), even for a class that slipped through", async () => {
    const site = {
      ...SAMPLE_SITE,
      sections: [{ ...SAMPLE_SITE.sections[0], html: '<div class="bg-[url(https://evil.test/x.png)] p-4"></div>' }],
    };
    expect(classNamesIn(site)).toContain("bg-[url(https://evil.test/x.png)]");
    const css = await buildSiteCss(site);
    expect(css).toContain(".p-4");
    expect(css).not.toMatch(/url\(/i);
  });
});

describe("renderSiteDocument", () => {
  it("renders visible sections in order with anchors, the theme and a strict CSP", () => {
    const site = setSectionHidden(SAMPLE_SITE, { id: "skills0001", hidden: true }).site;
    const html = renderSiteDocument(site, { css: "", imageHosts: [] });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<div id="intro" data-section="intro0001">');
    expect(html.indexOf('id="work"')).toBeLessThan(html.indexOf('id="contact"'));
    expect(html).not.toContain('id="skills"');
    expect(html).toContain("--site-accent:#f2542d");
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("img-src 'none'");
    expect(html).not.toMatch(/<script/i);
  });

  it("escapes page info", () => {
    const site = {
      ...SAMPLE_SITE,
      page: { ...SAMPLE_SITE.page, shareTitle: '</title><script>alert(1)</script>' },
    };
    const html = renderSiteDocument(site, { css: "" });
    expect(html).toContain("&lt;/title&gt;&lt;script&gt;");
    expect(html).not.toMatch(/<script/i);
  });

  it("keeps a style tag from being closed early by the CSS", () => {
    const html = renderSiteDocument(SAMPLE_SITE, { css: "a{}</style><script>alert(1)</script>" });
    expect(html).not.toMatch(/<\/style><script/i);
  });

  it("gives sections with the same name different anchors", () => {
    const site = updateSection(SAMPLE_SITE, { id: "numbers001", name: "Work" }).site;
    const html = renderSiteDocument(site, { css: "" });
    expect(html).toContain('id="work"');
    expect(html).toContain('id="work-2"');
  });

  it.each([
    ["My projects", "my-projects"],
    ["Über mich", "uber-mich"],
    ["2024", "section-2024"],
    ["!!!", "section-x"],
  ])("anchor for %s is %s", (name, anchor) => {
    expect(sectionAnchor(name)).toBe(anchor);
  });
});
