import { describe, expect, it } from "vitest";
import { themes } from "../src/browser/themes.js";

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as unknown as Rgb;
const mix = (top: Rgb, back: Rgb, share: number): Rgb =>
  top.map((value, i) => value * share + (back[i] ?? 0) * (1 - share)) as unknown as Rgb;

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe("built-in themes", () => {
  for (const [name, modes] of Object.entries(themes)) {
    for (const [mode, colors] of Object.entries(modes)) {
      it(`${name} (${mode}) is readable`, () => {
        const text = rgb(colors.text);
        const back = rgb(colors.background);
        const accent = rgb(colors.accent);
        const soft = mix(text, back, 0.05);
        const quiet = mix(text, back, 0.8);
        // WCAG 2.2 AA: 4.5 for text, 3 for switches and field borders.
        expect(contrast(rgb(colors.onAccent), accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(accent, soft)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(quiet, soft)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(text, mix(text, back, 0.09))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(rgb(colors.border), back)).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
