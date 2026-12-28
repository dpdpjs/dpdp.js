export interface Palette {
  accent: string;
  onAccent: string;
  background: string;
  text: string;
  border: string;
}

const palette = (
  accent: string,
  onAccent: string,
  background: string,
  text: string,
  border: string,
): Palette => ({ accent, onAccent, background, text, border });

/** The built-in themes. test/themes.test.ts checks the contrast of each one. */
export const themes = {
  slate: {
    light: palette("#2f3a46", "#ffffff", "#ffffff", "#27303a", "#6b7785"),
    dark: palette("#c7d3e0", "#14181c", "#14181c", "#eef2f5", "#8a97a3"),
  },
  blue: {
    light: palette("#1d4ed8", "#ffffff", "#ffffff", "#1f2937", "#6b7280"),
    dark: palette("#93c5fd", "#111827", "#111827", "#f3f4f6", "#9ca3af"),
  },
  teal: {
    light: palette("#0f766e", "#ffffff", "#ffffff", "#17302e", "#5f7a77"),
    dark: palette("#5eead4", "#0d1b1a", "#0d1b1a", "#e6f5f3", "#7d9a97"),
  },
  green: {
    light: palette("#166534", "#ffffff", "#ffffff", "#1c2f22", "#66796b"),
    dark: palette("#86efac", "#0f1a13", "#0f1a13", "#e9f5ec", "#869c8c"),
  },
  purple: {
    light: palette("#6d28d9", "#ffffff", "#ffffff", "#2e1f47", "#7c6f91"),
    dark: palette("#c4b5fd", "#17122a", "#17122a", "#f1edfb", "#9b90b5"),
  },
  rose: {
    light: palette("#be123c", "#ffffff", "#fffafb", "#3b1a23", "#8f6d76"),
    dark: palette("#fda4af", "#1f1216", "#1f1216", "#fbeef0", "#ab8b93"),
  },
  saffron: {
    light: palette("#9a3412", "#ffffff", "#fffaf3", "#38230f", "#8a7259"),
    dark: palette("#fdba74", "#1e150c", "#1e150c", "#fbf1e5", "#a99379"),
  },
  black: {
    light: palette("#000000", "#ffffff", "#ffffff", "#111111", "#666666"),
    dark: palette("#ffffff", "#000000", "#000000", "#ffffff", "#8c8c8c"),
  },
} satisfies Record<string, { light: Palette; dark: Palette }>;

export type ThemeName = keyof typeof themes;

export function themeCss(name: ThemeName): string {
  const { light, dark } = themes[name];
  const rules = (colors: Palette, error: string) => `
  --dpdp-accent: ${colors.accent};
  --dpdp-on-accent: ${colors.onAccent};
  --dpdp-background: ${colors.background};
  --dpdp-text: ${colors.text};
  --dpdp-border: ${colors.border};
  --dpdp-error: ${error};`;
  const night = rules(dark, "#fca5a5");
  return `:host {${rules(light, "#b91c1c")} }
:host([data-mode="dark"]) {${night} }
@media (prefers-color-scheme: dark) { :host([data-mode="auto"]) {${night} } }`;
}
