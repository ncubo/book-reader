export const themes = {
  Light: { paper: "#faf8f1", ink: "#322f29", accent: "#34594d", detail: "#925b35" },
  Sepia: { paper: "#f1e3c6", ink: "#463222", accent: "#724426", detail: "#87512b" },
  Dark: { paper: "#202422", ink: "#e3e1d8", accent: "#a9cfba", detail: "#e2b684" },
}

export const typefaces = {
  Georgia: 'Georgia, "Times New Roman", serif',
  Palatino: 'Palatino, "Palatino Linotype", "Book Antiqua", serif',
  "Sans serif": 'system-ui, sans-serif',
}

export const margins = {
  Narrow: "min(844px, 87%)",
  Standard: "min(744px, 85%)",
  Wide: "min(620px, 73%)",
}

export const lineSpacing = { Compact: 1.4, Standard: 1.65, Relaxed: 1.95 }

export interface Preferences {
  theme: keyof typeof themes
  font: keyof typeof typefaces
  size: number
  spacing: keyof typeof lineSpacing
  margins: keyof typeof margins
}

export const defaults: Preferences = {
  theme: "Light", font: "Georgia", size: 20, spacing: "Standard", margins: "Standard",
}

export function pageStyles(prefs: Preferences) {
  const { paper, ink, accent, detail } = themes[prefs.theme]
  return `
    :root {
      --theme-bg-color: ${paper};
      --ink: ${ink};
      --accent: ${accent};
      --detail: ${detail};
      --typeface: ${typefaces[prefs.font]};
      --spacing: ${lineSpacing[prefs.spacing]};
      font-size: ${prefs.size}px !important;
      background: ${paper} !important;
      color-scheme: ${prefs.theme === "Dark" ? "dark" : "light"};
    }
    body {
      font: ${prefs.size}px/var(--spacing) var(--typeface) !important;
      margin: 0 !important;
      color: var(--ink) !important;
      background: transparent !important;
      overflow-wrap: anywhere;
    }
  `
}

export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return defaults
  try {
    const value = JSON.parse(raw)
    if (
      typeof value?.theme !== "string" || !Object.hasOwn(themes, value.theme) ||
      typeof value.font !== "string" || !Object.hasOwn(typefaces, value.font) ||
      typeof value.spacing !== "string" || !Object.hasOwn(lineSpacing, value.spacing) ||
      typeof value.margins !== "string" || !Object.hasOwn(margins, value.margins) ||
      !Number.isInteger(value.size) || value.size < 14 || value.size > 32
    ) return defaults
    return value
  } catch {
    return defaults
  }
}
