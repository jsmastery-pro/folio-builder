import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  ChatIcon,
  CursorIcon,
  DevicesIcon,
  DocIcon,
  GitHubIcon,
  InstagramIcon,
  LayoutIcon,
  LinkedInIcon,
  LinkIcon,
  XIcon,
} from "@/components/ui/icons";
import { TEMPLATE_IDS } from "@/lib/site/templates/catalog";

function Feature({
  id,
  icon,
  title,
  children,
  art,
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  children: ReactNode;
  art: ReactNode;
}) {
  return (
    <article id={id} className="card relative flex min-h-[290px] scroll-mt-6 flex-col overflow-hidden p-[22px]">
      <span className="icon-tile mb-3 [&_svg]:size-[17px]">{icon}</span>
      <h3 className="mt-0 mb-1.5 font-serif text-[21px] leading-[1.2] font-medium tracking-[-0.005em]">{title}</h3>
      <p className="m-0 max-w-[25em] text-sm text-muted">{children}</p>
      <div className="relative mt-auto pt-5">{art}</div>
    </article>
  );
}

const shadowSm = "shadow-[0_10px_24px_-18px_rgba(0,0,0,.3)]";

function ImportArt() {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
      <div className={`grid gap-1.5 rounded-xl border border-line bg-white p-3 ${shadowSm}`}>
        {["w-[70%] bg-[#CFE0D2]", "", "w-[85%]", "", "w-[60%]"].map((cls, i) => (
          <i key={i} className={`block h-1.5 rounded-[3px] bg-[#E3EAE3] ${cls}`} />
        ))}
      </div>
      <span className="text-lg text-green">→</span>
      <div className="flex flex-wrap gap-[5px]">
        {["Name", "3 roles", "8 skills", "4 repos", "Bio"].map((f) => (
          <span key={f} className="rounded-full bg-[#E8F4EA] px-[9px] py-[3px] text-[11.5px] font-medium text-green">
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}

function ChatArt() {
  return (
    <div className="grid gap-2">
      <div className="justify-self-end rounded-[14px_14px_4px_14px] bg-ink px-3 py-2 text-[13px] text-white">
        Make my name bigger
      </div>
      <div className={`overflow-hidden rounded-xl border border-line bg-white text-[12.5px] ${shadowSm}`}>
        <div className="flex justify-between bg-[#EAF5EC] px-[11px] py-[7px] font-medium">
          <span>1 change</span>
          <span className="text-green">Undo</span>
        </div>
        <div className="border-t border-line px-[11px] py-[7px]">
          <code className="block font-mono text-[11px] text-green">setStyle</code>
          Name: size 104 → 125
        </div>
      </div>
    </div>
  );
}

function HandEditArt() {
  return (
    <>
      <div className="landscape grid h-[120px] place-items-center rounded-xl border border-line">
        <span className="relative z-[1] rounded-[2px] bg-white/55 px-0.5 font-serif text-[30px] text-[#0B2A17] outline-2 outline-offset-4 outline-green">
          Maya Okafor
        </span>
        <span className="absolute bottom-3.5 left-1/2 z-[1] -translate-x-1/2 rounded bg-green px-1.5 py-px text-[10.5px] text-white">
          424 × 99
        </span>
      </div>
      <div className="absolute -top-3.5 -right-1.5 z-[2] grid gap-1 rounded-[10px] border border-line bg-white px-2.5 py-2 text-[11.5px] shadow-[0_14px_30px_-18px_rgba(0,0,0,.35)]">
        <b className="text-[11px] font-medium text-muted">Typography</b>
        <span className="flex justify-between gap-4">
          Size <strong>104</strong>
        </span>
        <span className="flex justify-between gap-4">
          Weight <strong>400</strong>
        </span>
      </div>
    </>
  );
}

/** The three built-in templates, from their picker thumbnails. */
function TemplatesArt() {
  return (
    <div className="grid grid-cols-3 gap-2" aria-hidden="true">
      {TEMPLATE_IDS.map((id) => (
        <Image
          key={id}
          src={`/templates/${id}.jpg`}
          alt=""
          width={640}
          height={400}
          sizes="120px"
          className="aspect-[3/4] w-full rounded-[10px] border border-line object-cover object-left-top shadow-[0_10px_24px_-16px_rgba(0,0,0,.4)]"
        />
      ))}
    </div>
  );
}

function DevicesArt() {
  return (
    <div className="flex items-end justify-center gap-2.5" aria-hidden="true">
      <div className="landscape aspect-[16/10] w-[72%] rounded-[10px] border-[5px] border-[#18261D] shadow-[0_14px_30px_-18px_rgba(0,0,0,.5)]" />
      <div className="landscape aspect-[9/18] w-[22%] rounded-xl border-4 border-[#18261D] shadow-[0_14px_30px_-18px_rgba(0,0,0,.5)]" />
    </div>
  );
}

function ShareArt() {
  const chip = "grid size-[34px] place-items-center rounded-[10px] border border-line bg-white text-ink2 shadow-[0_8px_18px_-14px_rgba(0,0,0,.35)] [&_svg]:size-4";
  return (
    <div className="grid justify-items-center gap-2.5">
      <div className={`flex items-center gap-2.5 rounded-full border border-line bg-white py-[7px] pr-2 pl-3.5 text-[13px] ${shadowSm}`}>
        folio.site/maya
        <Link href="/sign-up" className="pill pill-green px-3 py-1.5 text-xs">
          Publish
        </Link>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5" aria-hidden="true">
        <span className={chip}>
          <LinkedInIcon />
        </span>
        <span className={chip}>
          <GitHubIcon />
        </span>
        <span className={chip}>
          <InstagramIcon />
        </span>
        <span className={chip}>
          <XIcon />
        </span>
      </div>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-[1140px] px-7 max-[900px]:px-5">
        <span className="block text-center text-[13px] font-semibold tracking-[0.02em] text-green">What you get</span>
        <h2 className="mx-auto mt-2.5 mb-3.5 max-w-[15em] text-center font-serif text-[clamp(34px,4.2vw,54px)] leading-[1.06] font-normal tracking-[-0.014em]">
          From resume to a portfolio <em className="italic">you’re proud of</em>
        </h2>
        <p className="mx-auto max-w-[34em] text-center text-ink2">
          The AI writes the first draft. You make it yours, by asking or by hand. Nothing ever looks broken, on
          any screen.
        </p>
        <div className="mt-[52px] grid grid-cols-3 gap-3.5 max-[900px]:grid-cols-1">
          <Feature icon={<DocIcon />} title="Start from your resume" art={<ImportArt />}>
            Paste it or upload the PDF. Add your GitHub and your best repos become projects.
          </Feature>
          <Feature icon={<ChatIcon />} title="Change it by asking" art={<ChatArt />}>
            “Make my name bigger.” “Center the intro.” The AI changes only what you asked, and you can undo it.
          </Feature>
          <Feature icon={<CursorIcon />} title="Or style anything by hand" art={<HandEditArt />}>
            Click any element to change its size, font, color, spacing or corners. Double-click to edit text.
          </Feature>
          <Feature id="templates" icon={<LayoutIcon />} title="Designed around you" art={<TemplatesArt />}>
            Let the AI design a page just for you, or start from a template for a product launch, a personal site
            or a local business. It rewrites the words with your details and keeps the design.
          </Feature>
          <Feature icon={<DevicesIcon />} title="Right on every screen" art={<DevicesArt />}>
            Desktop and mobile side by side while you edit. Most recruiters open your link on a phone.
          </Feature>
          <Feature icon={<LinkIcon />} title="One link, everywhere" art={<ShareArt />}>
            Publish in one click. Each share link is tagged, so you can see if views came from LinkedIn or GitHub.
          </Feature>
        </div>
      </div>
    </section>
  );
}
