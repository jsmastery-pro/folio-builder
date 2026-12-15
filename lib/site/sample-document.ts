import "server-only";

import { buildSiteCss } from "./css";
import { parseSite } from "./functions";
import { renderSiteDocument } from "./render";
import { SAMPLE_SITE } from "./sample";

/** The sample portfolio as a full HTML document, for the dev pages. */
export async function renderSampleDocument(): Promise<string> {
  const site = parseSite(SAMPLE_SITE);
  return renderSiteDocument(site, { css: await buildSiteCss(site) });
}
