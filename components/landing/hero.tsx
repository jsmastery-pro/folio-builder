import Link from "next/link";

import { GitHubIcon, InstagramIcon, LinkedInIcon, ResumeIcon } from "@/components/ui/icons";

import { AccountLinks } from "./account-links";
import { Logo, Stars, Vortex } from "./atmosphere";
import { PromptBox } from "./prompt-box";

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#templates", label: "Templates" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function Hero() {
  return (
    <header className="night pb-[150px]">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <Vortex className="-top-[18%] -right-[12%] h-[120%] w-[78%] opacity-95 max-[900px]:-right-1/2 max-[900px]:w-[140%]" />
        <Stars count={70} />
        <div className="moon top-[128px] right-[21%] max-[900px]:top-[86px] max-[900px]:right-6 max-[900px]:size-7" />
      </div>
      <div className="mx-auto max-w-[1140px] px-7 max-[900px]:px-5">
        <nav aria-label="Main" className="relative z-[2] flex items-center gap-7 py-[22px]">
          <Link href="/" aria-label="Folio home">
            <Logo />
          </Link>
          <div className="flex gap-1 max-[900px]:hidden">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-2.5 py-1.5 text-sm text-moon/75 no-underline hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <AccountLinks />
          </div>
        </nav>

        <div className="relative z-[2] mx-auto max-w-[820px] pt-[72px] max-[900px]:pt-10">
          <h1 className="mb-[22px] font-serif text-[clamp(44px,6vw,80px)] leading-[1.01] font-normal tracking-[-0.018em]">
            Turn your resume into a portfolio <em className="text-leaf italic">people remember.</em>
          </h1>
          <p className="m-0 max-w-[36em] text-[17px] text-moon/78">
            Paste your resume, add your GitHub, and get a designed portfolio in minutes. Change anything by
            asking or by editing it yourself, then share one link everywhere.
          </p>
          <PromptBox />
        </div>

        <div className="relative z-[2] mt-14 flex flex-wrap items-center justify-center gap-[34px] text-[14.5px] font-medium text-moon/85 max-[900px]:gap-[18px]">
          <span className="font-normal text-moon/55">One link for</span>
          <b className="flex items-center gap-2 font-semibold">
            <LinkedInIcon className="size-[18px]" />
            LinkedIn
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <GitHubIcon className="size-[18px]" />
            GitHub
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <InstagramIcon className="size-[18px]" />
            Instagram
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <ResumeIcon className="size-[18px]" />
            Your resume
          </b>
        </div>
      </div>
      <div className="mist" aria-hidden="true" />
    </header>
  );
}
