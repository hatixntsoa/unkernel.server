import { colorSchemes } from "./color-schemes.js";
import { COLOR_SCHEMES, CURSOR_STYLES, DISTROS, FONT_SUGGESTIONS, LIMITS, TAB_TITLES, BROWSER_FONT_SIZE } from "../config/config.js";
import { getSettings, onSettings, sanitize, updateSettings } from "./settings.js";
import { effectiveScheme } from "../ui/theme.js";
import { el } from "../utils/util.js";

const opts = (...pairs) => pairs.map(([id, name]) => ({ id, name }));

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const ICONS = {
  Startup: svg('<path d="M7 5l12 7-12 7z"/>'),
  Interaction: svg('<path d="M6 3l12 10h-7l-5 6z"/>'),
  Appearance: svg('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/>'),
  "Color schemes": svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>'),
  Defaults: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  Actions: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>'),
  Reset: svg('<path d="M4 12a8 8 0 1 0 3-6.2M7 2v4h4"/>'),
};

const SCHEMES = {
  "winux-dark": ["#0d1117", "#c9d1d9", "#1bf00f", "#4493f8"],
  "winux-light": ["#ffffff", "#464744", "#4e9a06", "#1975c5"],
};

/** Eases mouse wheel scrolling. */
function smoothWheel(node) {
  let target = 0;
  let frame = 0;
  function step() {
    const before = node.scrollTop;
    const distance = target - before;
    node.scrollTop = before + Math.sign(distance) * Math.max(1, Math.abs(distance) * 0.18);
    frame = Math.abs(distance) > 1 && node.scrollTop !== before ? requestAnimationFrame(step) : 0;
  }
  node.addEventListener("wheel", (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    e.stopPropagation();
    const max = node.scrollHeight - node.clientHeight;
    const from = frame ? target : node.scrollTop;
    target = Math.max(0, Math.min(max, from + e.deltaY * (e.deltaMode ? 32 : 1)));
    frame ||= requestAnimationFrame(step);
  }, { passive: false });
}

export function buildSettingsView() {
  let pending = {}; // unsaved changes
  let current = "Startup";
  const view = () => sanitize({ ...getSettings(), ...pending });
  const set = (key, value) => {
    pending[key] = value;
    refreshButtons();
  };

  function dropdown(key, options) {
    const summary = el("summary", {});
    const list = el("div", { class: "options" });
    const box = el("details", { class: "dropdown", name: "dropdown" }, summary, list);
    const buttons = options.map((o) => el("button", { type: "button", onclick: () => {
      set(key, o.id);
      sync();
      box.open = false;
      if (key === "colorScheme") show(current);
    } }, o.name));
    function sync() {
      const value = view()[key];
      summary.textContent = options.find((o) => o.id === value)?.name ?? String(value);
      buttons.forEach((b, i) => b.classList.toggle("selected", options[i].id === value));
    }
    list.append(...buttons);
    smoothWheel(list);
    sync();
    return box;
  }

  function number(key, [min, max], step) {
    const auto = key === "fontSize" || key === "uiFontSize";
    const shown = () => (auto && view()[key] === BROWSER_FONT_SIZE ? "" : view()[key]);
    const input = el("input", { class: "field", type: "number", min, max, step });
    if (auto) input.placeholder = `Browser default (${BROWSER_FONT_SIZE}px)`;
    input.value = shown();
    input.addEventListener("input", () => {
      if (input.value !== "") set(key, input.valueAsNumber);
      else if (auto) set(key, BROWSER_FONT_SIZE);
    });
    input.addEventListener("change", () => (input.value = shown()));
    return input;
  }

  function toggle(key) {
    const input = el("input", { class: "switch", type: "checkbox", role: "switch" });
    input.checked = view()[key];
    input.addEventListener("change", () => set(key, input.checked));
    return input;
  }

  function row(label, description, control) {
    (control.querySelector("summary") ?? control).setAttribute("aria-label", label);
    return el("div", { class: "card" },
      el("div", { class: "text" }, el("span", {}, label), el("small", {}, description)),
      control);
  }

  function preview() {
    const [bg, fg, green, blue] = SCHEMES[effectiveScheme(view())];
    return el("pre", { class: "preview", style: `background:${bg};color:${fg}` },
      el("b", { style: `color:${green}` }, "~/projects ⇒ "), "ls\n",
      el("span", { style: `color:${blue}` }, "scripts  styles  vendor"), "\nindex.html  README.md");
  }

  const PAGES = {
    Startup: () => [row("Default profile", "Opens on page load and with the + button", dropdown("defaultProfile", DISTROS))],
    Interaction: () => [row("Copy on select", "Selected text goes to the clipboard", toggle("copyOnSelect"))],
    Appearance: () => [
      row("Application theme", "Color of tabs, menus and settings",
        dropdown("theme", opts(["system", "Use browser theme"], ["light", "Light"], ["dark", "Dark"]))),
      row("Interface font", "Must be installed, except the bundled one", dropdown("uiFontFamily", opts(["", "System default"], ["Segoe UI", "Segoe UI"], ["Inter", "Inter"], ["Roboto", "Roboto"], ["Arial", "Arial"], ["Verdana", "Verdana"], ["Georgia", "Georgia"], ["Fira Code Nerd Font", "Fira Code Nerd Font"]))),
      row("Interface font size", "Tabs, menus and settings", number("uiFontSize", [12, 32], 1)),
      row("Tab title", "What each tab displays", dropdown("tabTitle", TAB_TITLES)),
    ],
    "Color schemes": () => [colorSchemes(view, set, () => show(current))],
    Defaults: () => [
      el("h2", {}, "Text"),
      row("Font face", "Must be installed, except the bundled one",
        dropdown("fontFamily", FONT_SUGGESTIONS.map((f) => ({ id: f, name: f })))),
      row("Font size", "Zoom with Ctrl or Alt and + / -", number("fontSize", LIMITS.fontSize, 1)),
      row("Line height", "1 is the tightest", number("lineHeight", LIMITS.lineHeight, 0.05)),
      row("Font weight", "Thickness of the text",
        dropdown("fontWeight", opts(["300", "Light"], ["normal", "Normal"], ["500", "Medium"], ["bold", "Bold"]))),
      el("h2", {}, "Cursor"),
      row("Cursor shape", "How the cursor looks", dropdown("cursorStyle", CURSOR_STYLES)),
      row("Cursor blinking", "Blink while focused", toggle("cursorBlink")),
      el("h2", {}, "Window"),
      row("Padding", "Space around the text, in pixels", number("padding", [0, 32], 1)),
      row("Bottom padding", "Space under the terminal, in pixels", number("paddingBottom", [0, 80], 1)),
      row("Scrollbar", "Scrolling works either way",
        dropdown("scrollbar", opts(["hidden", "Hidden"], ["visible", "Visible"]))),
      row("History size", "Lines kept per tab", number("scrollback", LIMITS.scrollback, 500)),
    ],
    Actions: () => [
      ["New tab", "Alt+Shift+T"], ["Close tab", "Alt+Shift+W"], ["Open a profile", "Alt+Shift+1 / 2"],
      ["Open settings", "Alt+,"], ["Zoom terminal", "Ctrl/Alt + / - / 0"],
      ["Toggle fullscreen", "Alt+F"],
    ].map(([name, keys]) => row(name, "Keyboard shortcut", el("kbd", {}, keys))),
  };

  const nav = el("nav", {});
  const indicator = el("div", { class: "nav-indicator" });
  nav.append(indicator);
  function moveIndicator() {
    const button = items[current];
    if (!button?.offsetHeight) return;
    indicator.style.height = `${button.offsetHeight - 24}px`;
    indicator.style.transform = `translateY(${button.offsetTop + 12}px)`;
  }
  new ResizeObserver(moveIndicator).observe(nav);
  const column = el("div", { class: "column" });
  const page = el("div", { class: "page" }, column);
  const heading = el("h1", {});
  const content = el("div", { class: "settings-content" }, heading, page);
  const save = el("button", { type: "button", class: "save", onclick: () => {
    const changes = pending;
    pending = {};
    updateSettings(changes);
  } }, "Save");
  const discard = el("button", { type: "button", onclick: () => {
    pending = {};
    show(current);
  } }, "Discard changes");
  const footer = el("footer", {}, save, discard);

  function refreshButtons() {
    const dirty = Object.keys(pending).some((key) => view()[key] !== getSettings()[key]);
    save.disabled = discard.disabled = !dirty;
  }

  const items = {};
  function navButton(name, label, onClick) {
    const button = el("button", { type: "button", title: label, onclick: onClick });
    button.innerHTML = `${ICONS[name]}<span>${label}</span>`;
    nav.append(button);
    return button;
  }

  function show(name) {
    const same = name === current;
    const top = page.scrollTop;
    current = name;
    for (const [key, button] of Object.entries(items)) button.classList.toggle("on", key === name);
    moveIndicator();
    heading.textContent = name;
    column.replaceChildren(...PAGES[name]());
    if (!same && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      column.animate(
        [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }],
        { duration: 250, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)" },
      );
    }
    page.scrollTop = same ? top : 0;
    refreshButtons();
  }

  for (const name of Object.keys(PAGES)) items[name] = navButton(name, name, () => show(name));
  const reset = navButton("Reset", "Reset to defaults", () => {
    pending = sanitize({});
    show(current);
  });
  reset.classList.add("reset");
  footer.prepend(reset);

  const element = el("div", { class: "settings" }, el("div", { class: "settings-body" }, nav, content), footer);
  const closeOutside = (event) => {
    for (const box of element.querySelectorAll("details[open]")) {
      if (!box.contains(event.target)) box.open = false;
    }
  };
  document.addEventListener("pointerdown", closeOutside);
  const stop = onSettings(() => show(current));
  show(current);

  return {
    element,
    destroy() {
      stop();
      document.removeEventListener("pointerdown", closeOutside);
    },
  };
}
