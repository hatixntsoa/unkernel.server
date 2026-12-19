import { DISTROS } from "./config/config.js";
import { getSettings, onSettings, updateSettings } from "./settings/settings.js";
import { distroIcon, icon } from "./ui/icons.js";
import { toggleMenu } from "./ui/menu.js";
import { activeFontSize, closeActiveTab, copySelection, initTabs, openSettingsTab, openTerminalTab, zoomActive } from "./ui/tabs.js";
import { applyTheme, systemDark } from "./ui/theme.js";
import { $, el } from "./utils/util.js";
import { isMobile } from "./ui/mobile.js";

const openDefault = () =>
  openTerminalTab(DISTROS.find((d) => d.id === getSettings().defaultProfile) ?? DISTROS[0]);

applyTheme(getSettings());
onSettings(applyTheme); // before initTabs, so terminals read the new colors
systemDark.addEventListener("change", () => updateSettings({}));

$("#new-tab").innerHTML = icon("plus");
$("#tab-menu").innerHTML = icon("chevron");
$("#new-tab").addEventListener("click", openDefault);

const about = $("#about");
$("#about-close").addEventListener("click", () => about.close());
about.addEventListener("click", (e) => e.target === about && about.close());

$("#tab-menu").addEventListener("click", (e) =>
  toggleMenu(e.currentTarget, [
    ...DISTROS.map((d, i) => ({
      icon: distroIcon(d),
      label: d.name,
      shortcut: `Alt+Shift+${i + 1}`,
      bold: d.id === getSettings().defaultProfile,
      onSelect: () => openTerminalTab(d),
    })),
    { separator: true },
    { icon: icon("settings"), label: "Settings", shortcut: "Alt+,", onSelect: openSettingsTab },
    { icon: icon("info"), label: "About", onSelect: () => about.showModal() },
  ]),
);

for (const d of DISTROS) {
  const button = el("button", { type: "button", class: "choice", onclick: () => openTerminalTab(d) });
  button.innerHTML = `${distroIcon(d)}<span>${d.name}</span>`;
  $("#empty .choices").append(button);
}

addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey) return;
  const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
  if (e.shiftKey && e.code === "KeyT") openDefault();
  else if (e.shiftKey && e.code === "KeyW") closeActiveTab();
  else if (e.shiftKey && DISTROS[digit - 1]) openTerminalTab(DISTROS[digit - 1]);
  else if (!e.shiftKey && e.code === "Comma") openSettingsTab();
  else return;
  e.preventDefault();
  e.stopPropagation();
}, true);

initTabs();
openDefault();

// Terminal zoom: Ctrl or Alt with + / - / 0
addEventListener("keydown", (e) => {
  if (e.ctrlKey === e.altKey || e.metaKey) return; // exactly one of them (skips AltGr)
  const size = activeFontSize() ?? NaN;
  let next;
  if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") next = size + 1;
  else if (e.key === "-" || e.code === "NumpadSubtract") next = size - 1;
  else if (e.code === "Digit0" || e.code === "Numpad0") next = null;
  else return;
  e.preventDefault(); // stops the browser's own zoom
  e.stopPropagation();
  zoomActive(next);
}, true);

const toggleFullscreen = async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen();
    if (!navigator.keyboard?.lock) console.warn("Keyboard Lock is not supported in this browser");
    else await navigator.keyboard.lock(["Escape", "F11"]);
  } catch (error) {
    console.warn("Fullscreen / keyboard lock failed:", error);
  }
};

addEventListener("keydown", (e) => {
  if (e.code === "F11" && document.fullscreenElement) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) navigator.keyboard?.unlock?.();
});
addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== "KeyF") return;
  e.preventDefault();
  e.stopPropagation();
  toggleFullscreen();
}, true);

const zoomBy = (step) => zoomActive((activeFontSize() ?? NaN) + step);
const overTerminal = (e) => e.target.closest?.(".terminal-host");

let wheelSum = 0;
addEventListener("wheel", (e) => {
  if (!(e.ctrlKey || e.altKey) || !overTerminal(e)) return;
  e.preventDefault(); // stops the browser's page zoom
  e.stopPropagation(); // and xterm's scrolling
  const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
  wheelSum += Math.max(-10, Math.min(10, delta)); // one mouse notch = one step
  const steps = Math.trunc(wheelSum / 10);
  if (!steps) return;
  wheelSum -= steps * 10;
  zoomBy(-steps);
}, { capture: true, passive: false });

// Safari on macOS reports pinches as gesture events instead
if (!isMobile) {
  let startSize = 0;
  addEventListener("gesturestart", (e) => {
    if (!overTerminal(e)) return;
    e.preventDefault();
    startSize = activeFontSize() ?? 0;
  }, true);
  addEventListener("gesturechange", (e) => {
    if (!startSize || !overTerminal(e)) return;
    e.preventDefault();
    zoomActive(Math.round(startSize * e.scale));
  }, true);
  addEventListener("gestureend", () => (startSize = 0), true);
}

addEventListener("keydown", (e) => {
  if (e.ctrlKey === e.altKey || e.metaKey || !e.shiftKey || e.code !== "KeyC") return;
  e.preventDefault();
  e.stopPropagation();
  copySelection();
}, true);
