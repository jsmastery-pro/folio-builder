import type { Site } from "./types";

/** Every class name used in the site's sections, sorted. Runs in the browser too. */
export function classNamesIn(site: Site): string[] {
  const names = new Set<string>();
  for (const section of site.sections) {
    for (const match of section.html.matchAll(/\bclass="([^"]*)"/g)) {
      for (const name of match[1].split(/\s+/)) if (name) names.add(name);
    }
  }
  return [...names].sort();
}
