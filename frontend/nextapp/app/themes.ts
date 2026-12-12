import type { CSSProperties } from "react";

export const fonts = {
  Classic: "Arial, Helvetica, sans-serif",
  Modern: "system-ui, sans-serif",
  Editorial: "Georgia, serif",
  Literary: '"Times New Roman", serif',
  Friendly: '"Trebuchet MS", Verdana, sans-serif',
  Mono: 'Consolas, "Courier New", monospace',
};

export type Design = {
  aiGenerated?: boolean;
  background: string;
  end: string;
  ink: string;
  accent: string;
  gradient: boolean;
  angle: number;
  font: keyof typeof fonts;
};

function palette(
  background: string,
  ink: string,
  accent: string,
  end?: string,
): Design {
  return {
    background,
    ink,
    accent,
    gradient: !!end,
    end: end ?? "#d9e5ff",
    angle: 135,
    font: "Classic",
  };
}

export const palettes: Record<string, Design> = {
  Blue: palette("#ffffff", "#202126", "#315fce"),
  Forest: palette("#eef8f1", "#15382c", "#19684f"),
  Plum: palette("#faf2ff", "#492459", "#76379e"),
  Sand: palette("#fff3dd", "#442915", "#93431c"),
  Midnight: palette("#15192e", "#fafaff", "#aabfff"),
  Rose: palette("#fff0f3", "#48132b", "#ae235c"),
  Lagoon: palette("#c7fff1", "#083644", "#075877", "#c1deff"),
  Sunrise: palette("#fff0bb", "#542135", "#932659", "#ffc3d7"),
  Aurora: palette("#152443", "#ffffff", "#adf8ee", "#593479"),
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function lowContrast(d: Design) {
  const backgrounds = d.gradient ? [d.background, d.end] : [d.background];
  return backgrounds.some((bg) =>
    [d.ink, d.accent].some((color) => {
      const a = luminance(bg),
        b = luminance(color);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5;
    }),
  );
}

// Move only the accent toward the question text until both endpoints pass.
export function readableDesign({
  theme,
  design,
}: {
  theme: string;
  design: Design;
}): Design {
  if (!lowContrast(design)) return design;
  for (let step = 1; step <= 10; step++) {
    const channels = [1, 3, 5].map((index) => {
      const start = parseInt(design.accent.slice(index, index + 2), 16);
      const end = parseInt(design.ink.slice(index, index + 2), 16);
      return Math.round(start + ((end - start) * step) / 10)
        .toString(16)
        .padStart(2, "0");
    });
    const candidate = { ...design, accent: "#" + channels.join("") };
    if (!lowContrast(candidate)) return candidate;
  }
  const preset = palettes[theme];
  return {
    ...preset,
    aiGenerated: true,
    gradient: true,
    end: theme === "Midnight" ? "#33365a" : preset.end,
    font: design.font,
  };
}

export function themeStyle(
  theme: string,
  custom?: Design | null,
): CSSProperties {
  const d = custom ?? palettes[theme] ?? palettes.Blue;
  return {
    background: d.gradient
      ? "linear-gradient(" +
        d.angle +
        "deg, " +
        d.background +
        ", " +
        d.end +
        ")"
      : d.background,
    fontFamily: fonts[d.font],
    "--ink": d.ink,
    "--accent": d.accent,
    "--button-text": luminance(d.accent) > 0.179 ? "black" : "white",
  } as CSSProperties;
}
