"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useWaitingPrompt, useWaitingTemplate } from "@/components/account/waiting-prompt-note";

/** Someone who wrote a prompt on the landing page, then signed in, goes straight to building it. */
export function WaitingPromptRedirect() {
  const router = useRouter();
  const prompt = useWaitingPrompt();
  const template = useWaitingTemplate();

  useEffect(() => {
    if (prompt) router.replace(template ? `/editor/new?template=${template}` : "/editor/new");
  }, [prompt, template, router]);

  return null;
}
