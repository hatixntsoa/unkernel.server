/**
 * The machines offered in the new-tab menu (and numbered Alt+Shift+1, 2, ...).
 * `image` is the read-only distro image served from /distros.
 * `iconUrl`: put an SVG in assets/icons/ and set e.g. "assets/icons/debian.svg"
 * to replace the built-in badge (see icons.js).
 */
export const DISTROS = await (await fetch(new URL("./machines.json", import.meta.url))).json();

export const SETTINGS_KEY = "unkernel.hatixntsoa.me:settings:v1";

// The browser's own default text size (usually 16, follows the user's browser setting).
export const BROWSER_FONT_SIZE = (() => {
  const probe = document.createElement("span");
  probe.style.cssText = "font: medium sans-serif; position: absolute; visibility: hidden";
  document.documentElement.append(probe);
  const size = Math.round(parseFloat(getComputedStyle(probe).fontSize)) || 16;
  probe.remove();
  // phones get 3/4 of the browser size (16 -> 12); desktop is unchanged
  return matchMedia("(pointer: coarse) and (hover: none)").matches ? Math.round(size * 0.75) : size;
})();

export const DEFAULT_SETTINGS = {
  defaultProfile: "debian",
  theme: "system",
  colorScheme: "auto", // "auto" (follow the theme) | "winux-dark" | "winux-light"
  tabTitle: "path", // "path" | "distro" | "distro-number"
  fontFamily: "Fira Code Nerd Font",
  fontSize: BROWSER_FONT_SIZE,
  lineHeight: 1.1,
  cursorStyle: "block", // "bar" | "block" | "underline"
  cursorBlink: true,
  scrollback: 5000,
};

export const COLOR_SCHEMES = [
  { id: "auto", name: "Match the theme (Winux Dark, Winux Light)" },
  { id: "winux-dark", name: "Winux Dark" },
  { id: "winux-light", name: "Winux Light" },
  { id: "campbell", name: "Campbell" },
];

export const TAB_TITLES = [
  { id: "path", name: "Working directory (path, with an ellipsis if long)" },
  { id: "distro", name: "Distro name" },
  { id: "distro-number", name: "Distro name with a number" },
];

export const CURSOR_STYLES = [
  { id: "bar", name: "Bar" },
  { id: "block", name: "Block" },
  { id: "underline", name: "Underline" },
];

export const FONT_SUGGESTIONS = [
  "Fira Code Nerd Font",
  "Cascadia Code",
  "Cascadia Mono",
  "Consolas",
  "JetBrains Mono",
  "Menlo",
  "Monaco",
  "Courier New",
  "monospace",
];

export const LIMITS = {
  fontSize: [8, 36],
  lineHeight: [1, 2],
  scrollback: [0, 100000],
};
