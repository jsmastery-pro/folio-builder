import { VortexDefs } from "@/components/landing/atmosphere";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { Pricing } from "@/components/landing/pricing";

export default function LandingPage() {
  return (
    <>
      <VortexDefs />
      <Hero />
      <main>
        <Features />
        <Pricing />
        <Faq />
      </main>
      <FinalCta />
    </>
  );
}
