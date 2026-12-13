export const systemDark = matchMedia("(prefers-color-scheme: dark)");

const ANSI = ["black", "red", "green", "yellow", "blue", "purple", "cyan", "white"];
export const TERM_KEYS = ["background", "foreground", "cursor", "selection", ...ANSI, ...ANSI.map((c) => `bright-${c}`)];

const resolveTheme = (theme) => (theme === "system" ? (systemDark.matches ? "dark" : "light") : theme);

export function effectiveScheme({ theme, colorScheme }) {
  if (colorScheme !== "auto") return colorScheme;
  return resolveTheme(theme) === "light" ? "winux-light" : "winux-dark";
}

export function applyTheme(settings) {
  const root = document.documentElement;
  const theme = resolveTheme(settings.theme);
  const scheme = effectiveScheme(settings);
  root.dataset.theme = theme;
  root.dataset.scheme = scheme;
  root.dataset.scrollbar = settings.scrollbar;
  root.style.setProperty("--term-pad", `${settings.padding}px`);
  root.style.setProperty("--term-pad-bottom", `${settings.paddingBottom}px`);
  root.style.setProperty("--ui-zoom", settings.uiFontSize / 14);
  root.style.setProperty("--font-ui", settings.uiFontFamily ? `"${settings.uiFontFamily}", system-ui, sans-serif` : "");
  for (const key of TERM_KEYS) {
    root.style.setProperty(`--term-${key}`, settings.schemeColors[scheme]?.[key] ?? "");
  }
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", theme);
}

export function xtermTheme() {
  const style = getComputedStyle(document.documentElement);
  const theme = {};
  for (const key of TERM_KEYS) {
    const name = key.replace("purple", "magenta").replace(/-(\w)/, (_, c) => c.toUpperCase());
    theme[name === "selection" ? "selectionBackground" : name] = style.getPropertyValue(`--term-${key}`).trim();
  }
  theme.cursorAccent = theme.background;
  return theme;
}

export function fontStack(name) {
  const custom = /[,"']/.test(name) ? name : `"${name}"`;
  return `${custom}, "Fira Code Nerd Font", ui-monospace, "Cascadia Code", Consolas, monospace`;
}
