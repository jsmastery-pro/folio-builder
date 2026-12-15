"use client";

import { useAuth } from "@clerk/nextjs";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { ArrowUpIcon, CheckIcon, GitHubIcon } from "@/components/ui/icons";
import { MAX_PROMPT_LENGTH } from "@/lib/ai/models";
import { track } from "@/lib/analytics/client";
import { TEMPLATE_CATALOG, templateInfo, type TemplateId } from "@/lib/site/templates/catalog";
import { saveWaitingPrompt } from "@/lib/waiting-prompt";

const EXAMPLES = [
  {
    label: "Developer",
    text: "Frontend engineer, 5 years, React and design systems. I want something clean and fast.",
  },
  {
    label: "Designer",
    text: "Product designer, 4 years, mobile apps and branding. I want big type and bold color.",
  },
  {
    label: "Student",
    text: "Computer science student looking for my first internship. Two class projects and a hackathon win.",
  },
];

const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/4 px-3 py-1.5 text-[13px] text-[#CFE3D4] transition-colors hover:border-lime/60 hover:text-white";

const DEFAULT_PLACEHOLDER =
  "Paste your resume, or describe yourself: “Frontend engineer in Lisbon, 5 years, design systems…”";

export function PromptBox({ className = "mt-9" }: { className?: string }) {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [prompt, setPrompt] = useState("");
  const [usedExample, setUsedExample] = useState(false);
  const [hint, setHint] = useState("");
  const [sending, setSending] = useState(false);
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const picked = template ? templateInfo(template) : null;
  const examples = picked ? [picked.example] : EXAMPLES;

  function pick(id: TemplateId) {
    setTemplate((current) => (current === id ? null : id));
    setHint("");
    textarea.current?.focus();
  }

  function fill(text: string) {
    setPrompt(text);
    setUsedExample(true);
    setHint("");
    textarea.current?.focus();
  }

  function addGitHub() {
    const next = `${prompt}${prompt.trim() ? "\n" : ""}GitHub: github.com/`;
    setPrompt(next);
    setHint("");
    requestAnimationFrame(() => {
      const el = textarea.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
    });
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = prompt.trim();
    if (!text) {
      setHint(picked?.ask ?? "Paste your resume or write a line about yourself first.");
      textarea.current?.focus();
      return;
    }
    setSending(true);
    track("prompt_submitted", { used_example: usedExample, prompt_length: text.length });
    saveWaitingPrompt(text, template ?? undefined);
    // Signed-in visitors skip sign-up and go straight to the build.
    router.push(isSignedIn ? (template ? `/editor/new?template=${template}` : "/editor/new") : "/sign-up");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
  }

  return (
    <div className={className}>
    <form
      onSubmit={submit}
      className={`rounded-[22px] border border-white/9 bg-[rgb(10_14_12/0.8)] px-4 pt-4 pb-3 shadow-[0_40px_90px_-30px_rgba(0,0,0,.85),inset_0_1px_0_rgba(255,255,255,.07)] backdrop-blur-[16px] text-left`}
    >
      <label htmlFor="prompt" className="sr-only">
        {picked ? `Describe your page for the ${picked.name} template` : "Paste your resume or describe yourself"}
      </label>
      <textarea
        id="prompt"
        ref={textarea}
        value={prompt}
        onChange={(e) => {
          setPrompt(e.target.value);
          if (hint) setHint("");
        }}
        onKeyDown={onKeyDown}
        maxLength={MAX_PROMPT_LENGTH}
        aria-describedby={hint ? "prompt-hint" : undefined}
        placeholder={picked?.placeholder ?? DEFAULT_PLACEHOLDER}
        className="block min-h-24 w-full resize-none border-0 bg-transparent text-base leading-normal text-[#EEF7EF] outline-none placeholder:text-moon/42"
      />
      {hint && (
        <p id="prompt-hint" role="alert" className="mb-2 text-[13px] text-lime">
          {hint}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {(!picked || picked.id === "personal") && (
          <>
            <button type="button" onClick={addGitHub} className={chip}>
              <GitHubIcon className="size-3.5" />
              Add GitHub
            </button>
            <span className="mx-0.5 h-[18px] w-px bg-white/12" aria-hidden="true" />
          </>
        )}
        {examples.map((example) => (
          <button key={example.label} type="button" onClick={() => fill(example.text)} className={chip}>
            {example.label}
          </button>
        ))}
        <button
          type="submit"
          disabled={sending}
          aria-label={picked ? `Build my page from the ${picked.name} template` : "Build my page"}
          className="ml-auto grid size-10 place-items-center rounded-full bg-lime text-ink shadow-[0_0_26px_rgba(214,247,107,.5)] transition-transform hover:scale-105 disabled:opacity-60"
        >
          <ArrowUpIcon className="size-[18px]" />
        </button>
      </div>
    </form>
    <div className="mt-5" role="group" aria-labelledby="template-picker-label">
      <p id="template-picker-label" className="mb-2.5 text-left text-[13px] text-moon/60">
        Or start from a template, and the AI rewrites it for you
      </p>
      <div className="grid grid-cols-3 gap-3 max-[560px]:gap-2">
        {TEMPLATE_CATALOG.map((t) => {
          const on = template === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => pick(t.id)}
              className={`rounded-2xl border p-1.5 pb-2.5 text-left transition-colors ${
                on ? "border-lime/70 bg-lime/8" : "border-white/10 bg-white/3 hover:border-white/25"
              }`}
            >
              <Image
                src={`/templates/${t.id}.jpg`}
                alt=""
                width={640}
                height={400}
                sizes="(max-width: 900px) 33vw, 260px"
                className="aspect-[16/10] w-full rounded-[11px] object-cover"
              />
              <span className="mt-2 flex items-center justify-between gap-2 px-1.5 text-[13.5px] leading-tight font-medium text-[#EEF7EF]">
                {t.name}
                {on && <CheckIcon className="size-4 shrink-0 text-lime" />}
              </span>
              <span className="mt-1 block px-1.5 text-[12px] leading-snug text-moon/55 max-[640px]:hidden">
                {t.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
    </div>
  );
}
