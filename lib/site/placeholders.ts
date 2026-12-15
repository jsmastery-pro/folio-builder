/**
 * Stand-in images for templates until the user uploads their own (step 2h).
 * They're inline SVG drawn only with theme classes (fill-surface, fill-accent,
 * fill-line, fill-fg, fill-muted), so they follow the page's accent and light or
 * dark mode, and they pass sanitize() without any image host. Each is marked
 * role="img" with the label "Placeholder image" so it can be found and replaced.
 */

export type PlaceholderKind = "browser" | "phones" | "kit" | "cover" | "portrait" | "document" | "room";

const LABEL = 'role="img" aria-label="Placeholder image"';

/** Rounded bars like lines of text. */
function bars(x: number, y: number, widths: number[], gap: number, height: number, cls: string): string {
  return widths
    .map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="${height}" rx="${height / 2}" class="${cls}"/>`)
    .join("");
}

/** A browser window with a dashboard: sidebar, three stat cards and a chart. */
function browser(): string {
  const cards = [0, 1, 2]
    .map(
      (i) =>
        `<rect x="${250 + i * 158}" y="170" width="142" height="84" rx="12" class="fill-bg"/>` +
        `<rect x="${266 + i * 158}" y="188" width="56" height="8" rx="4" class="fill-line"/>` +
        `<rect x="${266 + i * 158}" y="210" width="${70 + i * 12}" height="22" rx="6" class="${i === 0 ? "fill-accent" : "fill-fg"}"/>`,
    )
    .join("");
  return (
    `<rect x="70" y="56" width="660" height="430" rx="16" class="fill-surface"/>` +
    `<rect x="70" y="56" width="660" height="40" rx="16" class="fill-line"/><rect x="70" y="80" width="660" height="16" class="fill-line"/>` +
    `<circle cx="94" cy="76" r="5" class="fill-accent"/><circle cx="112" cy="76" r="5" class="fill-muted"/><circle cx="130" cy="76" r="5" class="fill-muted"/>` +
    `<rect x="300" y="67" width="200" height="18" rx="9" class="fill-surface"/>` +
    `<rect x="70" y="96" width="156" height="390" class="fill-bg"/>` +
    bars(92, 122, [92, 64, 78, 58, 84], 30, 10, "fill-line") +
    `<rect x="92" y="152" width="64" height="10" rx="5" class="fill-accent"/>` +
    `<rect x="250" y="118" width="190" height="18" rx="9" class="fill-fg"/><rect x="250" y="144" width="120" height="9" rx="4.5" class="fill-line"/>` +
    cards +
    `<rect x="250" y="272" width="458" height="192" rx="12" class="fill-bg"/>` +
    `<path d="M270 440 C 320 420, 350 360, 410 370 S 500 320, 560 330 S 650 280, 688 290 L 688 452 L 270 452 Z" class="fill-accent" opacity="0.14"/>` +
    `<path d="M270 440 C 320 420, 350 360, 410 370 S 500 320, 560 330 S 650 280, 688 290" fill="none" class="stroke-accent" stroke-width="4" stroke-linecap="round"/>`
  );
}

/** Two phones, tilted, showing a list app. */
function phones(): string {
  const phone = (x: number, y: number, angle: number, dark: boolean) =>
    `<g transform="translate(${x} ${y}) rotate(${angle})">` +
    `<rect x="-96" y="-198" width="192" height="396" rx="34" class="fill-fg"/>` +
    `<rect x="-87" y="-189" width="174" height="378" rx="27" class="fill-surface"/>` +
    `<rect x="-26" y="-182" width="52" height="13" rx="6.5" class="fill-fg"/>` +
    `<rect x="-68" y="-150" width="64" height="9" rx="4.5" class="fill-line"/>` +
    `<rect x="-68" y="-130" width="118" height="18" rx="7" class="fill-fg"/>` +
    `<rect x="-68" y="-98" width="136" height="104" rx="18" class="${dark ? "fill-fg" : "fill-accent"}"/>` +
    `<rect x="-52" y="-80" width="56" height="8" rx="4" class="fill-bg" opacity="0.7"/>` +
    `<rect x="-52" y="-62" width="86" height="18" rx="7" class="fill-bg"/>` +
    [0, 1, 2]
      .map(
        (i) =>
          `<rect x="-68" y="${18 + i * 46}" width="136" height="36" rx="11" class="fill-bg"/>` +
          `<circle cx="-49" cy="${36 + i * 46}" r="10" class="${i === 0 ? "fill-accent" : "fill-line"}"/>` +
          `<rect x="-32" y="${30 + i * 46}" width="${60 + i * 8}" height="8" rx="4" class="fill-line"/>`,
      )
      .join("") +
    `</g>`;
  return phone(312, 262, -7, false) + phone(492, 250, 6, true);
}

/** A UI kit: buttons, toggles, inputs, swatches and a type specimen. */
function kit(): string {
  return (
    `<rect x="76" y="64" width="648" height="380" rx="20" class="fill-surface"/>` +
    `<rect x="108" y="98" width="134" height="42" rx="21" class="fill-accent"/><rect x="134" y="115" width="82" height="8" rx="4" class="fill-bg"/>` +
    `<rect x="255" y="99" width="132" height="40" rx="20" fill="none" class="stroke-fg" stroke-width="2"/><rect x="280" y="115" width="82" height="8" rx="4" class="fill-fg"/>` +
    `<rect x="408" y="105" width="58" height="30" rx="15" class="fill-accent"/><circle cx="451" cy="120" r="11" class="fill-bg"/>` +
    `<rect x="480" y="105" width="58" height="30" rx="15" class="fill-line"/><circle cx="495" cy="120" r="11" class="fill-bg"/>` +
    `<rect x="556" y="104" width="32" height="32" rx="9" class="fill-fg"/><path d="M564 120 l6 6 l11 -13" fill="none" class="stroke-bg" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="607" y="105" width="30" height="30" rx="9" fill="none" class="stroke-line" stroke-width="2"/>` +
    `<rect x="108" y="166" width="300" height="48" rx="12" class="fill-bg"/><rect x="128" y="186" width="120" height="8" rx="4" class="fill-line"/>` +
    `<rect x="427" y="167" width="264" height="46" rx="12" class="fill-bg stroke-accent" stroke-width="2"/><rect x="446" y="186" width="90" height="8" rx="4" class="fill-fg"/>` +
    ["fill-accent", "fill-fg", "fill-muted", "fill-line", "fill-bg"]
      .map((cls, i) => `<rect x="${108 + i * 64}" y="240" width="52" height="52" rx="14" class="${cls}"/>`)
      .join("") +
    `<path d="M440 292 L462 240 L484 292 M448 274 H476" fill="none" class="stroke-fg" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="508" cy="278" r="14" fill="none" class="stroke-fg" stroke-width="6"/>` +
    bars(548, 250, [132, 96], 22, 10, "fill-line") +
    bars(108, 322, [360, 300, 330], 26, 10, "fill-line") +
    `<rect x="520" y="318" width="170" height="92" rx="14" class="fill-accent" opacity="0.16"/>` +
    `<rect x="540" y="340" width="80" height="10" rx="5" class="fill-accent"/><rect x="540" y="362" width="120" height="8" rx="4" class="fill-accent" opacity="0.5"/>`
  );
}

/** An abstract cover for an article or a photo: sun, hills and a horizon. Four variants. */
function cover(variant = 0): string {
  const v = ((variant % 4) + 4) % 4;
  const sun = [
    [560, 170, 86],
    [230, 150, 64],
    [420, 120, 110],
    [640, 230, 52],
  ][v];
  const lift = [0, 40, -30, 20][v];
  return (
    `<rect width="800" height="500" class="fill-accent" opacity="${[0.18, 0.1, 0.24, 0.14][v]}"/>` +
    `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" class="${v === 3 ? "fill-fg" : "fill-accent"}"/>` +
    `<path d="M0 ${360 + lift} C 140 ${300 + lift}, 250 ${330 + lift}, 360 ${300 + lift} S 620 ${250 + lift}, 800 ${300 + lift} L 800 500 L 0 500 Z" class="fill-accent" opacity="0.45"/>` +
    `<path d="M0 ${420 + lift / 2} C 160 ${380 + lift / 2}, 300 ${410 + lift / 2}, 450 ${380 + lift / 2} S 680 ${350 + lift / 2}, 800 ${380 + lift / 2} L 800 500 L 0 500 Z" class="fill-fg" opacity="0.85"/>`
  );
}

/** A head-and-shoulders outline for a profile photo. */
function portrait(): string {
  return (
    `<rect width="800" height="500" class="fill-accent" opacity="0.16"/>` +
    `<circle cx="400" cy="200" r="92" class="fill-muted" opacity="0.85"/>` +
    `<path d="M210 500 C 220 360, 300 318, 400 318 S 580 360, 590 500 Z" class="fill-muted" opacity="0.85"/>`
  );
}

/** A document on a tinted backdrop: an invoice, a report or a letter, with a check badge. */
function documentArt(): string {
  const rows = [0, 1, 2, 3]
    .map(
      (i) =>
        `<rect x="238" y="${236 + i * 40}" width="${[170, 130, 150, 110][i]}" height="10" rx="5" class="fill-muted" opacity="0.55"/>` +
        `<rect x="${506 - [56, 44, 50, 40][i]}" y="${236 + i * 40}" width="${[56, 44, 50, 40][i]}" height="10" rx="5" class="fill-fg"/>` +
        `<rect x="238" y="${258 + i * 40}" width="324" height="2" class="fill-line"/>`,
    )
    .join("");
  return (
    `<rect width="800" height="500" class="fill-accent" opacity="0.14"/>` +
    `<rect x="206" y="44" width="388" height="456" rx="14" class="fill-surface"/>` +
    `<circle cx="252" cy="96" r="18" class="fill-accent"/>` +
    `<rect x="380" y="82" width="126" height="16" rx="8" class="fill-fg"/><rect x="420" y="106" width="86" height="9" rx="4.5" class="fill-line"/>` +
    bars(238, 150, [120, 160, 96], 20, 9, "fill-line") +
    rows +
    `<rect x="400" y="410" width="106" height="22" rx="8" class="fill-accent"/><rect x="238" y="416" width="70" height="10" rx="5" class="fill-fg"/>` +
    `<circle cx="560" cy="430" r="44" class="fill-accent"/>` +
    `<path d="M540 431 l14 14 l26 -30" fill="none" class="stroke-bg" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

/** A calm room with an arched window, a pool of light and a plant. The middle works as a tall crop. */
function room(): string {
  return (
    `<rect width="800" height="500" class="fill-surface"/>` +
    `<path d="M310 330 V170 A90 90 0 0 1 490 170 V330 Z" class="fill-accent" opacity="0.8"/>` +
    `<circle cx="438" cy="150" r="26" class="fill-fg" opacity="0.75"/>` +
    `<path d="M400 80 V330 M310 210 H490" fill="none" class="stroke-surface" stroke-width="7"/>` +
    `<rect x="296" y="330" width="208" height="12" rx="4" class="fill-fg" opacity="0.25"/>` +
    `<rect y="384" width="800" height="116" class="fill-fg" opacity="0.12"/>` +
    `<path d="M310 384 H490 L560 500 H240 Z" class="fill-accent" opacity="0.3"/>` +
    `<rect x="262" y="398" width="300" height="20" rx="10" class="fill-fg" opacity="0.85"/>` +
    `<rect x="296" y="384" width="96" height="16" rx="6" class="fill-accent"/>` +
    `<path d="M540 408 V350" fill="none" class="stroke-fg" stroke-width="8" stroke-linecap="round" opacity="0.85"/>` +
    `<path d="M276 418 V444 M548 418 V444" fill="none" class="stroke-fg" stroke-width="8" stroke-linecap="round" opacity="0.85"/>` +
    `<rect x="214" y="344" width="44" height="44" rx="8" class="fill-fg" opacity="0.7"/>` +
    `<ellipse cx="226" cy="316" rx="12" ry="32" transform="rotate(-24 226 316)" class="fill-accent" opacity="0.8"/>` +
    `<ellipse cx="246" cy="308" rx="12" ry="36" transform="rotate(18 246 308)" class="fill-fg" opacity="0.55"/>` +
    `<ellipse cx="236" cy="298" rx="10" ry="34" class="fill-accent"/>`
  );
}

const ART: Record<PlaceholderKind, (variant?: number) => string> = {
  browser,
  phones,
  kit,
  cover,
  portrait,
  document: documentArt,
  room,
};

/**
 * A stand-in for a photo that has to go, in the same box: it takes the photo's
 * classes and covers the space the photo covered.
 */
export function placeholderInPlaceOf(kind: PlaceholderKind, className: string, variant = 0): string {
  const cls =
    className
      .split(/\s+/)
      .filter((token) => token && !token.startsWith("object-"))
      .join(" ") || "h-full w-full";
  return `<svg viewBox="0 0 800 500" class="block ${cls}" preserveAspectRatio="xMidYMid slice" ${LABEL}>${ART[kind](variant)}</svg>`;
}

/**
 * One stand-in image. `fill` sizes it to cover its box (for cards with a fixed
 * aspect ratio); otherwise it keeps its 8:5 shape at full width. `variant`
 * changes the cover's composition.
 */
export function placeholder(
  kind: PlaceholderKind,
  options: { fill?: boolean; className?: string; variant?: number } = {},
): string {
  const size = options.fill ? "h-full w-full" : "h-auto w-full";
  const aspect = options.fill ? ' preserveAspectRatio="xMidYMid slice"' : "";
  const extra = options.className ? ` ${options.className}` : "";
  return `<svg viewBox="0 0 800 500" class="block ${size}${extra}"${aspect} ${LABEL}>${ART[kind](options.variant)}</svg>`;
}
