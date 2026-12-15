import { PALETTES } from "./presets";
import type { Site } from "./types";

/** The empty site a first draft starts from, before the AI's brief sets the look. */
export function blankSite(): Site {
  return {
    sections: [],
    theme: {
      colors: { accent: "#3047f0", ...PALETTES.light },
      fonts: { display: "Geist", body: "Geist" },
      corners: "soft",
      mode: "light",
    },
    page: { name: "Your portfolio", slug: "my-portfolio", shareTitle: "", shareDescription: "" },
  };
}
