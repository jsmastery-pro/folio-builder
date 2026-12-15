import { HeadsetIcon } from "@/components/ui/icons";

const QUESTIONS = [
  {
    q: "Do I need to know how to code?",
    a: "No. You paste your resume, pick a template, and edit by clicking or by asking. Developers can still fine-tune every detail.",
  },
  {
    q: "Can I change the design later?",
    a: "Yes. Ask the AI to restyle it in a new direction, or change colors and fonts yourself. Your content stays.",
  },
  {
    q: "Will it look good on phones?",
    a: "Yes. Every template is built for mobile first, and you see the mobile version next to desktop while you edit.",
  },
  {
    q: "Can I import from LinkedIn?",
    a: "Paste your LinkedIn profile text or upload LinkedIn’s PDF export. We never log in to your account or scrape it.",
  },
  {
    q: "What does the AI actually change?",
    a: "It writes and rewrites the sections of your page. Every change is checked before it’s saved, and you can undo any of it.",
  },
  {
    q: "What happens when I run out of AI edits?",
    a: "Your portfolio stays live and you can keep editing by hand. AI edits reset every month, or you can upgrade to Pro.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="py-24">
      <div className="mx-auto grid max-w-[1140px] grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] items-start gap-14 px-7 max-[900px]:grid-cols-1 max-[900px]:gap-8 max-[900px]:px-5">
        <div>
          <span className="block text-[13px] font-semibold tracking-[0.02em] text-green">FAQ</span>
          <h2 className="mt-2.5 mb-3.5 max-w-[15em] font-serif text-[clamp(32px,3.6vw,46px)] leading-[1.06] font-normal tracking-[-0.014em]">
            Questions people ask before they start
          </h2>
          <p className="mt-0 mb-7 max-w-[26em] text-ink2">Short answers. If yours isn’t here, ask us.</p>
          <div className="max-w-[340px] rounded-card border border-line bg-[linear-gradient(180deg,#fff,#F4F9F3)] p-6 shadow-[0_30px_60px_-44px_rgba(16,70,34,.6)]">
            <span className="mb-3.5 grid size-9 place-items-center rounded-[11px] bg-tint text-green">
              <HeadsetIcon className="size-[18px]" />
            </span>
            <h3 className="mt-0 mb-1 font-serif text-[22px] font-medium">Still stuck?</h3>
            <p className="mt-0 mb-[18px] text-sm text-muted">We answer every message, usually within a day.</p>
            <a className="pill pill-green" href="mailto:support@folio.site">
              Contact support
            </a>
          </div>
        </div>
        <div className="grid gap-2.5">
          {QUESTIONS.map((item, i) => (
            <details key={item.q} open={i === 0} className="faq-item rounded-2xl border border-line bg-white/80 px-[18px]">
              <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 font-serif text-lg">
                {item.q}
              </summary>
              <p className="mt-0 mb-[18px] max-w-[38em] text-[14.5px] text-ink2">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
