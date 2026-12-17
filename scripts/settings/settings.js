// Settings store: loaded from localStorage, saved on every change.
// Storage can be missing or throw (private windows), so every access is guarded.

import {
  COLOR_SCHEMES, CURSOR_STYLES, DEFAULT_SETTINGS, DISTROS, LIMITS, SETTINGS_KEY, TAB_TITLES, BROWSER_FONT_SIZE,
} from "../config/config.js";

const listeners = new Set();

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
    if (raw.v !== 2) {
      if (raw.fontSize === 16) delete raw.fontSize;
      if (raw.uiFontSize === 17) delete raw.uiFontSize;
    }
    return raw;
  } catch {
    return {};
  }
}

function write() {
  try {
    const out = { ...state, v: 2 };
    // not stored while equal to the browser's size, so it keeps following it
    for (const key of ["fontSize", "uiFontSize"]) {
      if (out[key] === BROWSER_FONT_SIZE) delete out[key];
    }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(out));
  } catch {
    /* not persisted, still works for this visit */
  }
}

const pick = (value, list, fallback) => (list.some((item) => item.id === value) ? value : fallback);
const num = (value, [min, max], fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

function sanitize(raw) {
  const d = DEFAULT_SETTINGS;
  return {
    defaultProfile: pick(raw.defaultProfile, DISTROS, d.defaultProfile),
    theme: ["light", "dark"].includes(raw.theme) ? raw.theme : "system",
    fontWeight: ["300", "normal", "500", "bold"].includes(raw.fontWeight) ? raw.fontWeight : "normal",
    padding: Math.round(num(raw.padding, [0, 32], 8)),
    scrollbar: raw.scrollbar === "visible" ? "visible" : "hidden",
    copyOnSelect: raw.copyOnSelect === true,
    uiFontSize: Math.round(num(raw.uiFontSize, [12, 32], BROWSER_FONT_SIZE)),
    paddingBottom: Math.round(num(raw.paddingBottom, [0, 80], 12)),
    schemeColors: raw.schemeColors && typeof raw.schemeColors === "object" ? raw.schemeColors : {},
    uiFontFamily: typeof raw.uiFontFamily === "string" ? raw.uiFontFamily : "",
    colorScheme: pick(raw.colorScheme, COLOR_SCHEMES, d.colorScheme),
    tabTitle: pick(raw.tabTitle, TAB_TITLES, d.tabTitle),
    fontFamily: typeof raw.fontFamily === "string" && raw.fontFamily.trim() ? raw.fontFamily.trim() : d.fontFamily,
    fontSize: Math.round(num(raw.fontSize, LIMITS.fontSize, d.fontSize)),
    lineHeight: num(raw.lineHeight, LIMITS.lineHeight, d.lineHeight),
    cursorStyle: pick(raw.cursorStyle, CURSOR_STYLES, d.cursorStyle),
    cursorBlink: typeof raw.cursorBlink === "boolean" ? raw.cursorBlink : d.cursorBlink,
    scrollback: Math.round(num(raw.scrollback, LIMITS.scrollback, d.scrollback)),
  };
}

let state = sanitize(read());

function notify(patch) {
  for (const listener of listeners) listener(state, patch);
}

export const getSettings = () => state;

export function updateSettings(patch) {
  state = sanitize({ ...state, ...patch });
  write();
  notify(patch);
}

export function resetSettings() {
  state = sanitize({});
  write();
  notify({});
}

/** Calls fn(settings, patch) after every change. Returns an unsubscribe function. */
export function onSettings(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export { sanitize };
