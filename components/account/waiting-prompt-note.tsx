"use client";

import { useSyncExternalStore } from "react";

import { isTemplateId, type TemplateId } from "@/lib/site/templates/catalog";
import { readWaitingPrompt, readWaitingTemplate } from "@/lib/waiting-prompt";

const noSubscribe = () => () => {};

/** Reads the landing page prompt in the browser; `undefined` while rendering on the server. */
export function useWaitingPrompt(): string | null | undefined {
  return useSyncExternalStore(noSubscribe, readWaitingPrompt, () => undefined);
}

const readTemplate = (): TemplateId | null => {
  const id = readWaitingTemplate();
  return isTemplateId(id) ? id : null;
};

/** The template picked with the waiting prompt, if any; `undefined` on the server. */
export function useWaitingTemplate(): TemplateId | null | undefined {
  return useSyncExternalStore(noSubscribe, readTemplate, () => undefined);
}

/** On sign-up: tells someone who came from the prompt box that their prompt is kept. */
export function WaitingPromptNote() {
  const prompt = useWaitingPrompt();
  if (!prompt) return null;
  return (
    <p className="mb-5 max-w-[400px] text-center text-[14.5px] text-moon/80">
      Your prompt is saved. Create an account and we&rsquo;ll build your page from it.
    </p>
  );
}
