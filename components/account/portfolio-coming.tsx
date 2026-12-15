"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { PromptBox } from "@/components/landing/prompt-box";
import { templateInfo } from "@/lib/site/templates/catalog";

import { useWaitingPrompt, useWaitingTemplate } from "./waiting-prompt-note";

const glass =
  "rounded-[22px] border border-white/9 bg-[rgb(10_14_12/0.8)] shadow-[0_40px_90px_-30px_rgba(0,0,0,.85),inset_0_1px_0_rgba(255,255,255,.07)] backdrop-blur-[16px]";

/**
 * After sign-up: with a prompt from the landing page, the build starts in the
 * editor right away. Without one, this asks for it.
 */
export function PortfolioComing() {
  const router = useRouter();
  const prompt = useWaitingPrompt();
  const template = useWaitingTemplate();

  useEffect(() => {
    if (prompt) router.replace(template ? `/editor/new?template=${template}` : "/editor/new");
  }, [prompt, template, router]);

  return (
    <div className="w-full max-w-[680px] text-center">
      <h1 className="mb-4 font-serif text-[clamp(40px,5.4vw,64px)] leading-[1.02] font-normal tracking-[-0.018em]">
        Your portfolio is <em className="text-leaf italic">coming.</em>
      </h1>

      {prompt === undefined ? (
        <PromptSkeleton />
      ) : prompt ? (
        <>
          <p className="mx-auto m-0 max-w-[32em] text-[17px] text-moon/78" role="status">
            Opening the editor. Folio will design and write it from what you told us.
          </p>
          <figure className={`${glass} mt-9 px-6 py-5 text-left`}>
            <figcaption className="mb-2 text-[12.5px] font-semibold tracking-[0.08em] text-leaf/80 uppercase">
              {template ? `Your prompt · ${templateInfo(template).name} template` : "Your prompt"}
            </figcaption>
            <blockquote className="m-0 line-clamp-6 text-base leading-relaxed whitespace-pre-wrap text-[#EEF7EF]">
              {prompt}
            </blockquote>
          </figure>
        </>
      ) : (
        <>
          <p className="mx-auto m-0 max-w-[32em] text-[17px] text-moon/78">
            Tell us about yourself first: paste your resume or write a few lines about what you do.
          </p>
          <PromptBox />
        </>
      )}
    </div>
  );
}

function PromptSkeleton() {
  return (
    <div className={`${glass} mt-[74px] px-6 py-5`} aria-busy="true" aria-label="Loading your prompt">
      <div className="mb-3 h-3 w-24 animate-pulse rounded-full bg-white/10" />
      <div className="mb-2 h-3.5 w-full animate-pulse rounded-full bg-white/8" />
      <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-white/8" />
    </div>
  );
}
