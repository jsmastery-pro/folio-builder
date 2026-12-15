import { describe, expect, it } from "vitest";

import { fitHeadingsForPhones } from "./fit";

describe("fitHeadingsForPhones", () => {
  it("steps a wide-font headline down on phones and keeps the size from sm up", () => {
    const html = '<header><h1 class="text-6xl font-bold md:text-8xl">Product designer</h1></header>';
    // Syne runs about 0.95em per letter: "designer" at 60px is about 456px, at 36px about 274px.
    expect(fitHeadingsForPhones(html, "Syne")).toBe(
      '<header><h1 class="text-4xl font-bold md:text-8xl sm:text-6xl">Product designer</h1></header>',
    );
  });

  it("leaves headings that already fit alone", () => {
    const html = '<section><h2 class="text-5xl">Work</h2><h2 class="text-4xl">Let’s talk design</h2></section>';
    expect(fitHeadingsForPhones(html, "Syne")).toBe(html);
    expect(fitHeadingsForPhones('<h1 class="text-5xl">Engineer</h1>', "Inter")).toBe('<h1 class="text-5xl">Engineer</h1>');
  });

  it("does not add an sm size when one is already there", () => {
    const html = '<h2 class="text-5xl sm:text-6xl">Commissions</h2>';
    expect(fitHeadingsForPhones(html, "Syne")).toBe('<h2 class="text-2xl sm:text-6xl">Commissions</h2>');
  });

  it("counts uppercase as wider and reads arbitrary sizes", () => {
    expect(fitHeadingsForPhones('<h3 class="text-[56px] uppercase">Photography</h3>', "Inter")).toBe(
      '<h3 class="text-3xl uppercase sm:text-[56px]">Photography</h3>',
    );
  });

  it("measures the words, not the markup, and splits on hyphens", () => {
    const html = '<h1 class="text-6xl">I built a <span class="text-accent">food-waste</span> app</h1>';
    expect(fitHeadingsForPhones(html, "Geist")).toBe(html);
  });

  it("skips headings without a size class", () => {
    const html = '<h2 class="font-bold">Extraordinarily</h2>';
    expect(fitHeadingsForPhones(html, "Syne")).toBe(html);
  });
});
