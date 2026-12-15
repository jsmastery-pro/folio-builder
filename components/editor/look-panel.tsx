"use client";

import { fontStack, googleFontsUrl, PAIRINGS } from "@/lib/site/fonts";
import { ACCENTS, PALETTES } from "@/lib/site/presets";
import type { Site, Theme } from "@/lib/site/types";

import type { Commit } from "./canvas";

const PREVIEW_FONTS = googleFontsUrl(PAIRINGS.flatMap((p) => [p.display, p.body]));

const CORNERS: { value: Theme["corners"]; label: string }[] = [
  { value: "sharp", label: "Sharp" },
  { value: "soft", label: "Soft" },
  { value: "round", label: "Round" },
];

/** The Look tab: accent color, font pairing, corners and light or dark. */
export function LookPanel({ site, onCommit }: { site: Site; onCommit: Commit }) {
  const theme = site.theme;
  const first = site.page.name.split(" ")[0] || "Aa";
  const accent = theme.colors.accent.toLowerCase();
  const isPreset = ACCENTS.some((a) => a.hex === accent);

  return (
    <>
      {/* Every pairing's fonts, so each button previews its own headline font. */}
      <link rel="stylesheet" href={PREVIEW_FONTS} precedence="default" />

      <Group title="Accent color">
        <div className="flex flex-wrap items-center gap-2">
          {ACCENTS.map((a) => (
            <button
              key={a.hex}
              type="button"
              title={a.name}
              aria-label={a.name}
              aria-pressed={accent === a.hex}
              onClick={() => onCommit({ type: "setTheme", theme: { colors: { accent: a.hex } } }, { kind: "theme" })}
              className={`size-[26px] rounded-full ${
                accent === a.hex
                  ? "shadow-[0_0_0_2px_#0a1d11,0_0_0_3.5px_var(--color-lime)]"
                  : "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]"
              }`}
              style={{ background: a.hex }}
            />
          ))}
          <label
            title="Custom color"
            className={`relative size-[26px] cursor-pointer overflow-hidden rounded-full ${
              isPreset
                ? "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]"
                : "shadow-[0_0_0_2px_#0a1d11,0_0_0_3.5px_var(--color-lime)]"
            }`}
            style={{
              background: isPreset
                ? "conic-gradient(#f2542d,#e8a317,#0e9f6e,#3047f0,#7b61ff,#e5487d,#f2542d)"
                : accent,
            }}
          >
            <input
              type="color"
              aria-label="Custom accent color"
              value={accent}
              onChange={(e) =>
                onCommit(
                  { type: "setTheme", theme: { colors: { accent: e.target.value } } },
                  { kind: "theme", coalesce: "accent" },
                )
              }
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </Group>

      <Group title="Fonts" note="headline / text">
        <div className="grid grid-cols-2 gap-1.5">
          {PAIRINGS.map((p) => {
            const on = theme.fonts.display === p.display && theme.fonts.body === p.body;
            return (
              <button
                key={p.name}
                type="button"
                aria-pressed={on}
                title={`${p.display} / ${p.body}`}
                onClick={() =>
                  onCommit({ type: "setTheme", theme: { fonts: { display: p.display, body: p.body } } }, { kind: "theme" })
                }
                className={`grid gap-0.5 overflow-hidden rounded-[10px] border bg-white/3 px-2.5 py-2 text-left text-ed-ink ${
                  on ? "border-lime shadow-[0_0_0_1px_var(--color-lime)]" : "border-white/13 hover:border-lime/45"
                }`}
              >
                <span
                  className="truncate text-[21px] leading-[1.1]"
                  style={{ fontFamily: fontStack(p.display) }}
                  aria-hidden="true"
                >
                  {first}
                </span>
                <b className="text-[11.5px] font-semibold">{p.name}</b>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Corners">
        <Segmented
          label="Corners"
          options={CORNERS}
          value={theme.corners}
          onChange={(corners) => onCommit({ type: "setTheme", theme: { corners } }, { kind: "theme" })}
        />
      </Group>

      <Group title="Mode">
        <Segmented
          label="Mode"
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          value={theme.mode}
          onChange={(mode) =>
            onCommit({ type: "setTheme", theme: { mode, colors: PALETTES[mode] } }, { kind: "theme" })
          }
        />
      </Group>
    </>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-white/8 px-4 py-3.5">
      <h3 className="mb-2.5 flex justify-between text-[12.5px] font-semibold">
        {title}
        {note ? <small className="font-normal text-ed-muted">{note}</small> : null}
      </h3>
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-[9px] border border-white/8 bg-black/25 p-[3px]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => value !== o.value && onChange(o.value)}
          className={`flex-1 rounded-[7px] p-1.5 ${value === o.value ? "bg-white/10 text-ed-ink" : "text-ed-muted hover:text-ed-ink"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
