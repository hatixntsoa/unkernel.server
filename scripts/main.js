import { DISTROS } from "./config/config.js";
import { getSettings, onSettings, updateSettings } from "./settings/settings.js";
import { distroIcon, icon } from "./ui/icons.js";
import { toggleMenu } from "./ui/menu.js";
import { closeActiveTab, initTabs, openSettingsTab, openTerminalTab } from "./ui/tabs.js";
import { applyTheme, systemDark } from "./ui/theme.js";
import { $, el } from "./utils/util.js";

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
  const size = getSettings().fontSize;
  let next;
  if (e.key === "+" || e.key === "=" || e.code === "NumpadAdd") next = size + 1;
  else if (e.key === "-" || e.code === "NumpadSubtract") next = size - 1;
  else if (e.code === "Digit0" || e.code === "Numpad0") next = 16;
  else return;
  e.preventDefault(); // stops the browser's own zoom
  e.stopPropagation();
  updateSettings({ fontSize: next });
}, true);

const toggleFullscreen = () => {
  const request = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
  request?.catch(() => {});
};

addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== "KeyF") return;
  e.preventDefault();
  e.stopPropagation();
  toggleFullscreen();
}, true);

// triple tap on the terminal (touch screens)
let taps = 0;
let lastTap = 0;
addEventListener("pointerup", (e) => {
  if (e.pointerType !== "touch" || !e.isPrimary || !e.target.closest?.(".terminal-host")) return;
  taps = e.timeStamp - lastTap < 400 ? taps + 1 : 1;
  lastTap = e.timeStamp;
  if (taps < 3) return;
  taps = 0;
  toggleFullscreen();
}, true);
