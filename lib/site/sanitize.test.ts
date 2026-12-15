import { afterEach, describe, expect, it, vi } from "vitest";

import { defaultImageHosts, sanitize } from "./sanitize";

const BLOB = "abc123.public.blob.vercel-storage.com";
const clean = (html: string) => sanitize(html, { imageHosts: [BLOB] });

/** Nothing in the output can run code or load from outside. */
function expectInert(html: string) {
  const out = clean(html).toLowerCase();
  expect(out).not.toMatch(/<script|<iframe|<object|<embed|<form|<input|<button|<textarea|<select/);
  expect(out).not.toMatch(/<style|<link|<meta|<base|<svg[^>]*\son|<use|<foreignobject|<animate|<set\b/);
  expect(out).not.toMatch(/\son[a-z]+\s*=/);
  expect(out).not.toMatch(/javascript:|vbscript:|data:|url\(/);
  return out;
}

describe("sanitize: scripts", () => {
  it.each([
    "<script>alert(1)</script>",
    "<SCRIPT SRC=https://evil.test/x.js></SCRIPT>",
    "<scr<script>ipt>alert(1)</scr</script>ipt>",
    "<script\n>alert(1)</script\n>",
    "<div><script>document.cookie</script>Hello</div>",
    "<noscript><p title=\"</noscript><img src=x onerror=alert(1)>\"></noscript>",
    "<template><script>alert(1)</script></template>",
    "<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>",
  ])("removes %s", (html) => {
    expectInert(html);
  });

  it("removes the script's content, not just the tag", () => {
    expect(clean("<p>Hi</p><script>var secret = 1</script>")).toBe("<p>Hi</p>");
  });
});

describe("sanitize: event handlers", () => {
  it.each([
    '<img src="https://abc123.public.blob.vercel-storage.com/a.png" onerror="alert(1)">',
    '<div onclick="alert(1)">Click</div>',
    '<a href="https://example.com" onmouseover="alert(1)">x</a>',
    '<p ONLOAD="alert(1)">x</p>',
    '<p onfocus=alert(1) autofocus tabindex=0>x</p>',
    "<svg onload=alert(1)><path d=\"M0 0\"/></svg>",
    '<div style="color:red" onanimationstart="alert(1)">x</div>',
    '<p\tonclick="alert(1)">x</p>',
    '<p/onclick="alert(1)">x</p>',
  ])("strips handlers from %s", (html) => {
    expectInert(html);
  });

  it("keeps the element and its text", () => {
    expect(clean('<div onclick="alert(1)" class="p-4">Click</div>')).toBe(
      '<div class="p-4">Click</div>',
    );
  });
});

describe("sanitize: iframes and embedded content", () => {
  it.each([
    '<iframe src="https://evil.test"></iframe>',
    '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    '<object data="https://evil.test/x.swf"></object>',
    '<embed src="https://evil.test/x.swf">',
    '<frameset><frame src="https://evil.test"></frameset>',
    '<video src="https://evil.test/v.mp4" autoplay></video>',
    '<audio src="https://evil.test/a.mp3"></audio>',
    '<portal src="https://evil.test"></portal>',
  ])("removes %s", (html) => {
    const out = expectInert(html);
    expect(out).not.toMatch(/<frame|<video|<audio|<portal|evil\.test/);
  });
});

describe("sanitize: links", () => {
  it.each([
    '<a href="javascript:alert(1)">x</a>',
    '<a href="JaVaScRiPt:alert(1)">x</a>',
    '<a href=" javascript:alert(1)">x</a>',
    '<a href="java\nscript:alert(1)">x</a>',
    '<a href="java\tscript:alert(1)">x</a>',
    '<a href="&#106;avascript:alert(1)">x</a>',
    '<a href="&#x6A;&#x61;&#x76;&#x61;&#x73;&#x63;&#x72;&#x69;&#x70;&#x74;&#x3A;alert(1)">x</a>',
    '<a href="javascript&colon;alert(1)">x</a>',
    '<a href="\u0001javascript:alert(1)">x</a>',
    '<a href="vbscript:msgbox(1)">x</a>',
    '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>',
    '<a href="file:///etc/passwd">x</a>',
    '<a href="//evil.test">x</a>',
    '<a href="/admin">x</a>',
  ])("removes the href from %s", (html) => {
    const out = expectInert(html);
    expect(out).toBe("<a>x</a>");
  });

  it.each([
    ['<a href="https://github.com/ana">GitHub</a>', "https://github.com/ana"],
    ['<a href="http://example.com/x?y=1">x</a>', "http://example.com/x?y=1"],
    ['<a href="mailto:ana@example.com">Email</a>', "mailto:ana@example.com"],
    ['<a href="#projects">Work</a>', "#projects"],
  ])("keeps %s", (html, href) => {
    expect(clean(html)).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });

  it("adds rel to links that open a new tab, and drops other targets", () => {
    expect(clean('<a href="https://x.dev" target="_blank">x</a>')).toBe(
      '<a href="https://x.dev" target="_blank" rel="noopener noreferrer">x</a>',
    );
    expect(clean('<a href="https://x.dev" target="_top" rel="opener">x</a>')).toBe(
      '<a href="https://x.dev">x</a>',
    );
  });
});

describe("sanitize: images", () => {
  it("keeps images from our Blob store", () => {
    const html = `<img src="https://${BLOB}/me.jpg" alt="Ana" class="rounded-full">`;
    expect(clean(html)).toBe(`<img src="https://${BLOB}/me.jpg" alt="Ana" class="rounded-full" />`);
  });

  it.each([
    '<img src="https://evil.test/track.gif">',
    `<img src="http://${BLOB}/me.jpg">`,
    `<img src="https://${BLOB}.evil.test/me.jpg">`,
    `<img src="https://user:pass@${BLOB}/me.jpg">`,
    '<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=">',
    '<img src="javascript:alert(1)">',
    "<img src=x>",
    "<img>",
    `<img srcset="https://evil.test/a.png 1x">`,
    `<picture><source srcset="https://evil.test/a.png"><img src="https://evil.test/b.png"></picture>`,
  ])("removes %s", (html) => {
    const out = expectInert(html);
    expect(out).not.toContain("<img");
    expect(out).not.toContain("evil.test");
  });

  it("drops every image when no store is set up yet", () => {
    expect(sanitize(`<img src="https://${BLOB}/me.jpg">`, { imageHosts: [] })).toBe("");
  });
});

describe("sanitize: default image hosts", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("allows our Blob store from NEXT_PUBLIC_BLOB_HOST, and the stock photo sites", () => {
    vi.stubEnv("NEXT_PUBLIC_BLOB_HOST", BLOB.toUpperCase());
    expect(defaultImageHosts()).toEqual([BLOB, "images.unsplash.com", "images.pexels.com"]);
    const ours = `<img src="https://${BLOB}/images/me-x1.webp" alt="Me" />`;
    expect(sanitize(ours)).toBe(ours);
    const stock = '<img src="https://images.unsplash.com/photo-1?w=800" alt="Desk" />';
    expect(sanitize(stock)).toBe(stock);
  });

  it.each([
    "https://other.public.blob.vercel-storage.com/me.jpg",
    "https://evil.test/me.jpg",
    "https://cdn.example.com/me.jpg",
    "https://images.unsplash.com.evil.test/me.jpg",
  ])("strips an image from %s", (src) => {
    vi.stubEnv("NEXT_PUBLIC_BLOB_HOST", BLOB);
    expect(sanitize(`<img src="${src}" alt="x">`)).toBe("");
  });

  it("keeps only the stock photo sites when the store isn't set up", () => {
    vi.stubEnv("NEXT_PUBLIC_BLOB_HOST", "");
    expect(defaultImageHosts()).toEqual(["images.unsplash.com", "images.pexels.com"]);
    expect(sanitize(`<img src="https://${BLOB}/me.jpg">`)).toBe("");
  });
});

describe("sanitize: styles and CSS", () => {
  it.each([
    "<style>body{background:url(https://evil.test/x)}</style>",
    '<link rel="stylesheet" href="https://evil.test/x.css">',
    '<div style="background:url(https://evil.test/x.png)">x</div>',
    '<div style="background-image: url(javascript:alert(1))">x</div>',
    '<div style="behavior:url(x.htc)">x</div>',
    '<div style="width:expression(alert(1))">x</div>',
    '<div style="color:red">x</div>',
    '<div class="bg-[url(https://evil.test/x.png)] p-4">x</div>',
    "<div class=\"[background:url('https://evil.test')]\">x</div>",
  ])("removes what could load or run something: %s", (html) => {
    const out = expectInert(html);
    expect(out).not.toContain("evil.test");
    expect(out).not.toContain("style=");
  });

  it("drops only the unsafe class, not its neighbors", () => {
    expect(clean('<div class="bg-[url(https://evil.test/x.png)] p-4 text-fg">x</div>')).toBe(
      '<div class="p-4 text-fg">x</div>',
    );
  });

  it("keeps theme colors and simple properties in inline styles", () => {
    expect(clean('<p style="color:var(--site-accent);text-align:center">x</p>')).toBe(
      '<p style="color:var(--site-accent);text-align:center">x</p>',
    );
  });

  it("keeps ordinary Tailwind classes", () => {
    const html = '<div class="grid gap-6 md:grid-cols-2 bg-accent/10 hover:text-accent">x</div>';
    expect(clean(html)).toBe(html);
  });
});

describe("sanitize: forms and page-level tags", () => {
  it.each([
    '<form action="https://evil.test"><input name="password"><button>Go</button></form>',
    '<input type="text" value="x">',
    "<textarea>secret</textarea>",
    "<select><option>a</option></select>",
    '<meta http-equiv="refresh" content="0;url=https://evil.test">',
    '<base href="https://evil.test/">',
    "<title>Fake</title>",
  ])("removes %s", (html) => {
    const out = expectInert(html);
    expect(out).not.toMatch(/<form|<input|<meta|<base|<title|evil\.test/);
  });
});

describe("sanitize: SVG icons", () => {
  it("keeps simple icon shapes", () => {
    const out = clean(
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/><circle cx="12" cy="12" r="3"/></svg>',
    );
    expect(out).toContain("<svg");
    expect(out).toContain('<path d="M4 12h16"');
    expect(out).toContain('<circle cx="12" cy="12" r="3"');
  });

  it.each([
    '<svg><use href="https://evil.test/sprite.svg#a"/></svg>',
    "<svg><foreignObject><script>alert(1)</script></foreignObject></svg>",
    '<svg><a href="javascript:alert(1)"><text>x</text></a></svg>',
    '<svg><animate attributeName="href" to="javascript:alert(1)"/></svg>',
    '<svg><image href="https://evil.test/x.png"/></svg>',
    '<svg><path fill="url(https://evil.test/x.svg#g)" d="M0 0"/></svg>',
    "<svg><script>alert(1)</script></svg>",
  ])("removes what could load or run something: %s", (html) => {
    const out = expectInert(html);
    expect(out).not.toContain("evil.test");
  });
});

describe("sanitize: odd input", () => {
  it.each([
    "<!-- <script>alert(1)</script> -->",
    "<!--><script>alert(1)</script>-->",
    "<p>unclosed <b>tags <i>everywhere",
    "<<p>>double<</p>>",
    '<div id="x" id="onclick=alert(1)">x</div>',
    "\u0000<script>alert(1)</script>",
  ])("stays inert: %s", (html) => {
    expectInert(html);
  });

  it("keeps ids that work as anchors and drops odd ones", () => {
    expect(clean('<h2 id="projects">x</h2>')).toBe('<h2 id="projects">x</h2>');
    expect(clean('<h2 id="1 bad id">x</h2>')).toBe("<h2>x</h2>");
  });

  it("keeps plain text intact, escaped", () => {
    expect(clean("<p>5 &lt; 6 &amp; Tom's \"quote\"</p>")).toBe("<p>5 &lt; 6 &amp; Tom's \"quote\"</p>");
  });
});

describe("sanitize: what the editor adds", () => {
  it("keeps the hidden attribute the editor uses to hide an element", () => {
    expect(clean('<p hidden="">Old job</p>')).toBe('<p hidden="">Old job</p>');
  });

  it("drops editing attributes if they ever reach a save", () => {
    expect(clean('<p contenteditable="plaintext-only" spellcheck="true" data-folio-selected="">x</p>')).toBe("<p>x</p>");
  });
});
