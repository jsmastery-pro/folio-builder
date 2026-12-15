import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";

import { BillingProvider } from "@/components/billing/billing";
import { Editor } from "@/components/editor/editor";
import { getAiEdits, getProPlanId, noteSubscription } from "@/lib/billing";
import { AI_EDIT_LIMIT, PRO_PLAN } from "@/lib/plans";
import { blankSite } from "@/lib/site/blank";
import { buildSiteCss } from "@/lib/site/css";
import { parseSite } from "@/lib/site/functions";
import { SAMPLE_SITE } from "@/lib/site/sample";
import { getTemplate, isTemplateId } from "@/lib/site/templates";
import { getPublishState } from "@/lib/publishing";
import { getSite } from "@/lib/sites";

export const metadata: Metadata = { title: "Editor" };

export default async function EditorPage(props: PageProps<"/editor/[siteId]">) {
  const { userId, has } = await auth.protect();
  const pro = has({ plan: PRO_PLAN });
  await noteSubscription(userId, pro);
  const [edits, planId] = await Promise.all([getAiEdits(userId, pro), getProPlanId()]);
  return (
    <BillingProvider pro={pro} planId={planId} edits={edits} freeLimit={pro ? AI_EDIT_LIMIT.free : edits.limit}>
      {await editorFor(userId, props)}
    </BillingProvider>
  );
}

async function editorFor(userId: string, { params, searchParams }: PageProps<"/editor/[siteId]">) {
  const { siteId } = await params;
  const { template: templateParam } = await searchParams;
  // Tailwind's compiler reads the clock while it resolves files: render per request.
  await io();

  // "new" builds a draft from the waiting prompt (with ?template=<id>, the AI
  // rewrites that template instead of starting blank) and saves it as it goes.
  // "sample" and a template id open those pages to try the editor, unsaved.
  // Anything else is one of the user's saved sites.
  if (siteId === "new") {
    const template = isTemplateId(templateParam) ? getTemplate(templateParam) : null;
    const site = template ? parseSite(template.site) : blankSite();
    return (
      <Editor
        siteId={siteId}
        initialSite={site}
        initialCss={await buildSiteCss(site)}
        status={template ? `New draft from the ${template.name} template · not saved yet` : "New draft · not saved yet"}
        start="build"
        template={template?.id}
      />
    );
  }
  if (isTemplateId(siteId)) {
    const template = getTemplate(siteId);
    const site = parseSite(template.site);
    return (
      <Editor
        siteId={siteId}
        initialSite={site}
        initialCss={await buildSiteCss(site)}
        status={`${template.name} template · changes aren’t saved yet`}
      />
    );
  }
  if (siteId !== "sample") {
    const valid = /^[a-z0-9]{6,40}$/.test(siteId);
    const [saved, publish] = valid
      ? await Promise.all([getSite(userId, siteId), getPublishState(userId, siteId)])
      : [null, null];
    if (!saved) notFound();
    return (
      <Editor
        siteId={saved.id}
        initialSite={saved.site}
        initialCss={await buildSiteCss(saved.site)}
        status="Draft · all changes saved"
        published={{
          slug: publish?.slug ?? null,
          site: publish?.published ?? null,
          at: publish?.publishedAt?.toISOString() ?? null,
        }}
        saved={{
          revision: saved.revision,
          versions: saved.versions.map((v) => ({ id: v.id, site: v.site, createdAt: v.createdAt.toISOString() })),
        }}
      />
    );
  }

  const site = parseSite(SAMPLE_SITE);
  const css = await buildSiteCss(site);

  return <Editor siteId={siteId} initialSite={site} initialCss={css} status="Sample page · changes aren’t saved yet" />;
}
