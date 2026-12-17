// Touch devices: keyboard-aware layout, pinch zoom and the extra keys row.
import { getSettings, updateSettings } from "../settings/settings.js";
import { $, el } from "../utils/util.js";

export const isMobile = matchMedia("(pointer: coarse) and (hover: none)").matches;

const mods = { ctrl: false, alt: false };
const modButtons = {};

function setMod(name, on) {
  mods[name] = on;
  modButtons[name]?.classList.toggle("on", on);
  modButtons[name]?.setAttribute("aria-pressed", String(on));
}
const clearMods = () => (setMod("ctrl", false), setMod("alt", false));

/* Offers the combo to the app's own keydown handlers. True if one of them took it. */
function appShortcut(char) {
  const shifted = "!@#$%^&*(".indexOf(char); // Shift+1..9 on a phone keyboard
  let code = "";
  if (shifted >= 0) code = `Digit${shifted + 1}`;
  else if (/^[a-z]$/i.test(char)) code = `Key${char.toUpperCase()}`;
  else if (/^\d$/.test(char)) code = `Digit${char}`;
  else if (char === ",") code = "Comma";

  const event = new KeyboardEvent("keydown", {
    key: char,
    code,
    ctrlKey: mods.ctrl,
    altKey: mods.alt,
    shiftKey: shifted >= 0 || /^[A-Z]$/.test(char),
    cancelable: true,
  });
  return !window.dispatchEvent(event); // false means preventDefault() was called
}

/** Applies a sticky Ctrl / Alt to one character typed on the phone keyboard. */
export function applyModifiers(data) {
  if ((!mods.ctrl && !mods.alt) || data.length !== 1) return data;
  if (appShortcut(data)) {
    clearMods();
    return "";
  }
  let out = data;
  if (mods.ctrl) {
    const code = data.toUpperCase().charCodeAt(0);
    if (code >= 64 && code <= 95) out = String.fromCharCode(code & 31);
    else if (data === " ") out = "\x00";
    else if (data === "/") out = "\x1f";
    else if (data === "?") out = "\x7f";
  }
  if (mods.alt) out = "\x1b" + out;
  clearMods();
  return out;
}
const KEYS = [
  ["Esc", "esc"], ["/", "/"], ["—", "-"], ["Home", "H"], ["↑", "A"], ["End", "F"], ["PgUp", "5"],
  ["Tab", "tab"], ["Ctrl", "ctrl"], ["Alt", "alt"], ["←", "D"], ["↓", "B"], ["→", "C"], ["PgDn", "6"],
];

function sequence(key, term) {
  const m = 1 + (mods.alt ? 2 : 0) + (mods.ctrl ? 4 : 0);
  if (key === "esc") return mods.alt ? "\x1b\x1b" : "\x1b";
  if (key === "tab") return mods.alt ? "\x1b\t" : "\t";
  if (key === "5" || key === "6") return m > 1 ? `\x1b[${key};${m}~` : `\x1b[${key}~`;
  if (m > 1) return `\x1b[1;${m}${key}`;
  return (term.modes.applicationCursorKeysMode ? "\x1bO" : "\x1b[") + key;
}

function initKeybar(getTab) {
  const bar = el("div", { id: "keybar" });
  for (const [label, key] of KEYS) {
    const button = el("button", { type: "button", tabindex: "-1" }, label);
    // keeps focus on the terminal, so the keyboard stays open
    button.addEventListener("pointerdown", (e) => e.preventDefault());
    button.addEventListener("click", () => {
      navigator.vibrate?.(5); // haptic tick, in milliseconds
      if (key === "ctrl" || key === "alt") return setMod(key, !mods[key]);
      const tab = getTab();
      if (!tab?.term) return;
      const typed = key === "/" || key === "-";
      const out = typed ? applyModifiers(key) : sequence(key, tab.term);
      clearMods();
      if (!out) return; // an app shortcut took it, such as Ctrl + - to zoom out
      tab.session?.input(out);
      tab.term.scrollToBottom();
    });
    if (key === "ctrl" || key === "alt") modButtons[key] = button;
    bar.append(button);
  }
  $("#app").append(bar);
}

/* Keeps the app exactly inside the area above the phone keyboard. */
function initViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const update = () => {
    if (vv.scale > 1.01) return;
    const style = document.documentElement.style;
    style.setProperty("--vv-height", `${vv.height}px`);
    style.setProperty("--vv-top", `${vv.offsetTop}px`);
    const field = document.activeElement;
    if (field?.matches?.(".settings input[type=number]")) {
      requestAnimationFrame(() => field.scrollIntoView({ block: "nearest" }));
    }
  };
  vv.addEventListener("resize", update);
  vv.addEventListener("scroll", update);
  update();
}

function initPinch() {
  const panes = $("#panes");
  let startDistance = 0;
  let startSize = 0;
  const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  panes.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 2 || !e.target.closest(".terminal-host")) return;
    startDistance = distance(e.touches);
    startSize = getSettings().fontSize;
    e.stopPropagation();
  }, { capture: true, passive: true });

  panes.addEventListener("touchmove", (e) => {
    if (!startDistance || e.touches.length !== 2) return;
    e.preventDefault();
    e.stopPropagation(); // stops xterm from scrolling while pinching
    const size = Math.round(startSize * (distance(e.touches) / startDistance));
    if (size !== getSettings().fontSize) updateSettings({ fontSize: size });
  }, { capture: true, passive: false });

  const end = (e) => e.touches.length < 2 && (startDistance = 0);
  panes.addEventListener("touchend", end, true);
  panes.addEventListener("touchcancel", end, true);
  // iOS Safari's own page zoom
  panes.addEventListener("gesturestart", (e) => e.preventDefault());
}

/* One-finger scrolling: pixel by pixel, with momentum. */
function initScroll(getTab) {
  const panes = $("#panes");
  let term, screen, row;
  let offset = 0; // pixels scrolled into the current line
  let lastY = null;
  let samples = [];
  let frame = 0;
  let paintFrame = 0;

  // queued after xterm's own render frame, so rows and offset change together
  function paint() {
    const target = screen;
    cancelAnimationFrame(paintFrame);
    paintFrame = requestAnimationFrame(() => {
      target.style.transform = offset ? `translate3d(0, ${-offset}px, 0)` : "";
    });
  }

  /* Returns false once the top or bottom is reached. */
  function scroll(pixels) {
    const buffer = term.buffer.active;
    const total = offset + pixels;

    if (buffer.type === "alternate") {
      // less, vim: no history, so send arrow keys
      const lines = Math.trunc(total / row);
      offset = total - lines * row;
      const arrow = (term.modes.applicationCursorKeysMode ? "\x1bO" : "\x1b[") + (lines < 0 ? "A" : "B");
      if (lines) getTab()?.session?.input(arrow.repeat(Math.abs(lines)));
      return true;
    }

    let lines = Math.floor(total / row);
    offset = total - lines * row;
    let more = true;
    const next = buffer.viewportY + lines;
    if (next < 0 || next >= buffer.baseY) {
      lines = (next < 0 ? 0 : buffer.baseY) - buffer.viewportY;
      offset = 0;
      more = false;
    }
    if (lines) term.scrollLines(lines);
    paint();
    return more;
  }

  /* Comes to rest on a whole line. */
  function settle() {
    if (!term?.element || !offset) return;
    if (term.buffer.active.type !== "alternate" && offset > row / 2) term.scrollLines(1);
    offset = 0;
    paint();
  }

  const on = (type, handler) =>
    panes.addEventListener(type, (e) => {
      if (!e.target.closest(".terminal-host")) return;
      e.stopPropagation(); // keeps xterm's own touch scrolling out
      handler(e);
    }, { capture: true, passive: false });

  on("touchstart", (e) => {
    cancelAnimationFrame(frame);
    lastY = null;
    const current = getTab()?.term;
    if (e.touches.length !== 1 || !current) return settle();
    if (current !== term) offset = 0;
    term = current;
    screen = term.element.querySelector(".xterm-screen");
    row = screen.offsetHeight / term.rows;
    lastY = e.touches[0].clientY;
    samples = [{ y: lastY, t: e.timeStamp }];
  });

  on("touchmove", (e) => {
    if (lastY === null || e.touches.length !== 1) return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    scroll(lastY - y);
    lastY = y;
    samples = samples.filter((s) => e.timeStamp - s.t < 100);
    samples.push({ y, t: e.timeStamp });
  });

  const release = (e) => {
    if (lastY === null) return;
    const first = samples[0];
    const elapsed = e.timeStamp - first.t;
    let velocity = elapsed > 0 ? (first.y - lastY) / elapsed : 0; // px per ms
    const rested = e.timeStamp - samples.at(-1).t > 80;
    lastY = null;
    if (rested || Math.abs(velocity) < 0.1) return settle();

    let previous = performance.now();
    const glide = (now) => {
      const step = Math.max(0, now - previous);
      previous = now;
      const more = scroll(velocity * step);
      velocity *= Math.exp(-step / 325); // bigger number glides longer
      if (more && Math.abs(velocity) > 0.02) frame = requestAnimationFrame(glide);
      else settle();
    };
    frame = requestAnimationFrame(glide);
  };
  on("touchend", release);
  on("touchcancel", release);
}

export function initMobile(getTab) {
  if (!isMobile) return;
  document.documentElement.classList.add("mobile");
  initViewport();
  initKeybar(getTab);
  initPinch();
  initScroll(getTab);
}
