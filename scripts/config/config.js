/**
 * The machines offered in the new-tab menu (and numbered Alt+Shift+1, 2, ...).
 * `image` is the read-only distro image served from /distros.
 * `iconUrl`: put an SVG in assets/icons/ and set e.g. "assets/icons/debian.svg"
 * to replace the built-in badge (see icons.js).
 */
export const DISTROS = await (await fetch(new URL("./machines.json", import.meta.url))).json();

export const SETTINGS_KEY = "unkernel.hatixntsoa.me:settings:v1";

export const DEFAULT_SETTINGS = {
  defaultProfile: "debian",
  theme: "system",
  colorScheme: "auto", // "auto" (follow the theme) | "winux-dark" | "winux-light"
  tabTitle: "path", // "path" | "distro" | "distro-number"
  fontFamily: "Fira Code Nerd Font",
  fontSize: 16,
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
