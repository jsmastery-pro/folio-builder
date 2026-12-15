import "server-only";

import { createHash } from "node:crypto";

import type { InlineScript } from "@/lib/site/render";

/**
 * The only JavaScript on a published page: it tells our server about the view,
 * with the site id from the page's `folio-site` meta tag, the referrer and any
 * utm_source. Our server sends it on to PostHog; the page never loads PostHog.
 */
const CODE =
  '(function(){try{var m=document.querySelector(\'meta[name="folio-site"]\');if(!m)return;' +
  'var b=JSON.stringify({site:m.content,referrer:document.referrer||null,utm_source:new URLSearchParams(location.search).get("utm_source")});' +
  'if(!(navigator.sendBeacon&&navigator.sendBeacon("/api/views",b)))fetch("/api/views",{method:"POST",body:b,keepalive:true})}catch(e){}})()';

export const VIEW_COUNTER: InlineScript = {
  code: CODE,
  hash: `sha256-${createHash("sha256").update(CODE).digest("base64")}`,
};
