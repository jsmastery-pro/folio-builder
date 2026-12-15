import type { ComponentProps } from "react";

import type { ClerkProvider } from "@clerk/nextjs";

type Appearance = NonNullable<ComponentProps<typeof ClerkProvider>["appearance"]>;

/**
 * Clerk's components in Folio's look: the prototype's greens, Geist, soft corners
 * and pill buttons. Hex values, not CSS variables, because Clerk mixes them with
 * `color-mix()` for hover and border shades.
 */
export const clerkAppearance: Appearance = {
  // Clerk's styles sit in their own layer, below Tailwind's utilities (see globals.css),
  // so the classes in `elements` win.
  cssLayerName: "clerk",
  variables: {
    colorPrimary: "#1d7a42",
    colorPrimaryForeground: "#ffffff",
    colorForeground: "#0b1a12",
    colorMutedForeground: "#66776c",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#0b1a12",
    colorBorder: "#dce6db",
    colorRing: "#47e07b",
    colorDanger: "#c2410c",
    fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
    fontFamilyButtons: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  options: {
    socialButtonsVariant: "blockButton",
  },
  elements: {
    cardBox: "rounded-[22px] shadow-[0_40px_90px_-30px_rgb(0_0_0/0.85)] border border-white/10",
    card: "rounded-[22px] px-8 py-9 max-[480px]:px-5",
    headerTitle: "font-serif text-[28px] leading-tight font-normal tracking-[-0.01em] text-ink",
    headerSubtitle: "text-muted",
    formButtonPrimary:
      "rounded-full bg-green py-2.5 text-[14.5px] font-semibold shadow-none hover:bg-[#186a39]",
    socialButtonsBlockButton: "rounded-full border-line",
    formFieldInput: "rounded-xl",
    footer: "bg-mint",
    footerActionLink: "font-semibold text-green hover:text-[#186a39]",
  },
};
