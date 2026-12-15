import { escapeHtml } from "./render";

/** The page /s/<slug> shows when nothing is published there. Plain HTML, no JavaScript. */
export function notFoundPage(slug: string): string {
  const name = escapeHtml(slug.slice(0, 40));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'">
<title>Nothing here yet · Folio</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Newsreader:ital,wght@0,400;1,400&display=swap">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font:15px/1.5 Geist,system-ui,sans-serif;color:#E7F3E9;background:radial-gradient(60% 50% at 50% 0%,rgba(47,162,90,.35),transparent 70%),#030c06}
main{max-width:460px;text-align:center}
h1{font:400 44px/1.05 Newsreader,Georgia,serif;letter-spacing:-.015em;margin:0 0 12px}
h1 em{color:#D9F8C5}
p{color:#8CA393;margin:0 0 26px}
code{color:#D6F76B;font:13.5px ui-monospace,Menlo,monospace}
a{display:inline-flex;padding:10px 18px;border-radius:999px;background:#D6F76B;color:#0B1A12;font-weight:600;text-decoration:none}
a:focus-visible{outline:2px solid #D6F76B;outline-offset:3px}
</style>
</head>
<body>
<main>
<h1>Nothing here <em>yet.</em></h1>
<p>No page is published at <code>/s/${name}</code>. It may have moved, or been taken offline.</p>
<a href="/">Make your own page with Folio</a>
</main>
</body>
</html>
`;
}
