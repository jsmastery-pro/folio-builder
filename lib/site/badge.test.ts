import { describe, expect, it } from "vitest";

import { BADGE_HTML, withBadge } from "./badge";

describe("withBadge", () => {
  it("puts the badge right after the page's content", () => {
    const html = "<body><main>hi</main><script>x</script></body>";
    expect(withBadge(html)).toBe(`<body><main>hi</main>\n${BADGE_HTML}<script>x</script></body>`);
  });

  it("leaves a page without <main> alone", () => {
    expect(withBadge("<body>hi</body>")).toBe("<body>hi</body>");
  });
});
