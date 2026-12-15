import type { Site } from "../types";

import { TEMPLATE_CATALOG, templateInfo, type TemplateId, type TemplateInfo } from "./catalog";
import { LOCAL_SITE } from "./local";
import { PERSONAL_SITE } from "./personal";
import { PRODUCT_SITE } from "./product";

export { isTemplateId, TEMPLATE_IDS, type TemplateId } from "./catalog";

/**
 * The built-in templates: optional starting points, one for each kind of site,
 * each with its own structure. They are not the Look tab's "Restyle with AI"
 * directions.
 */
export type Template = TemplateInfo & { site: Site };

const SITES: Record<TemplateId, Site> = { product: PRODUCT_SITE, personal: PERSONAL_SITE, local: LOCAL_SITE };

export const TEMPLATES: Template[] = TEMPLATE_CATALOG.map((info) => ({ ...info, site: SITES[info.id] }));

export function getTemplate(id: TemplateId): Template {
  return { ...templateInfo(id), site: SITES[id] };
}
