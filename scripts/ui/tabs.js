// Tabs: the tab strip, one pane per tab, and the terminals inside them.

import { distroIcon, icon } from "./icons.js";
import { startSession } from "../machines/machine.js";
import { buildSettingsView } from "../settings/settings-view.js";
import { getSettings, onSettings } from "../settings/settings.js";
import { fontStack, xtermTheme } from "./theme.js";
import { $, el } from "../utils/util.js";
import { applyModifiers, initMobile, isMobile } from "./mobile.js";
import { LIMITS } from "../config/config.js";

const tabsEl = $("#tabs");
const panesEl = $("#panes");
const emptyEl = $("#empty");

const tabs = [];
let activeId = null;
let sequence = 0;

const active = () => tabs.find((tab) => tab.id === activeId);
const terminals = () => tabs.filter((tab) => tab.term);

/* ---------- per-tab zoom (null = follow Settings) ---------- */

const sizeOf = (tab, s = getSettings()) => tab.fontSize ?? s.fontSize;

export const activeFontSize = () => {
  const tab = active();
  return tab?.term ? sizeOf(tab) : undefined;
};

/** A number sets this tab's size, null puts it back to the Settings size. */
export function zoomActive(size) {
  const tab = active();
  if (!tab?.term) return;
  if (size === null) tab.fontSize = null;
  else if (Number.isFinite(size)) tab.fontSize = Math.min(LIMITS.fontSize[1], Math.max(LIMITS.fontSize[0], Math.round(size)));
  else return;
  tab.term.options.fontSize = sizeOf(tab);
  fit(tab);
}

export function copySelection() {
  const term = active()?.term;
  if (term?.hasSelection()) navigator.clipboard?.writeText(term.getSelection()).catch(() => {});
}

/* ---------- fonts ---------- */

const fontLoads = new Map();

function ensureFont(s = getSettings()) {
  const spec = `${s.fontSize}px ${fontStack(s.fontFamily)}`;
  if (!fontLoads.has(spec)) {
    const load = document.fonts.load(spec).catch(() => {});
    fontLoads.set(spec, Promise.race([load, new Promise((resolve) => setTimeout(resolve, 2500))]));
  }
  return fontLoads.get(spec);
}

/* ---------- titles ---------- */

const cleanTitle = (title) => title.match(/^[^@\s]+@[^:\s]+:\s*(.+)$/)?.[1] ?? title;

function promptPath(term) {
  const buffer = term.buffer.active;
  if (buffer.type === "alternate") return null;
  const line = buffer.getLine(buffer.baseY + buffer.cursorY);
  return line?.translateToString(true).match(/^(.*?) ⇒(?: |$)/)?.[1] ?? null;
}

function titleOf(tab) {
  if (tab.kind === "settings") return "Settings";
  const { distro } = tab;
  switch (getSettings().tabTitle) {
    case "distro":
      return distro.name;
    case "distro-number": {
      const n = tabs.filter((t) => t.distro === distro).indexOf(tab) + 1;
      return n > 1 ? `${distro.name} (${n})` : distro.name;
    }
    default:
      return tab.oscTitle || tab.promptPath || distro.name;
  }
}

function refreshTitle(tab) {
  const title = titleOf(tab);
  tab.titleEl.textContent = title;
  tab.node.title = title;
}


/* ---------- drag to reorder ---------- */

function makeDraggable(tab) {
  const { node } = tab;
  let armed = false; // may this gesture drag?
  let dragging = false;

  // stops the browser from scrolling the strip while a finger is dragging a tab
  node.addEventListener("touchmove", (e) => armed && e.preventDefault(), { passive: false });
  node.addEventListener("contextmenu", (e) => armed && e.preventDefault());
  node.addEventListener("dragstart", (e) => e.preventDefault());

  node.addEventListener("pointerdown", (down) => {
    if (down.button !== 0 || down.target.closest(".tab-close")) return;
    const startX = down.clientX;
    const grab = startX - node.getBoundingClientRect().left;
    // if the strip can scroll, touch needs a short hold, so swiping still scrolls
    const hold = down.pointerType === "touch" && tabsEl.scrollWidth > tabsEl.clientWidth;
    armed = !hold;
    const timer = hold ? setTimeout(() => (armed = true), 250) : 0;

    const move = (e) => {
      if (e.pointerId !== down.pointerId) return;
      if (!dragging) {
        if (Math.abs(e.clientX - startX) < 5) return;
        if (!armed) return stop(e); // a swipe, not a drag
        dragging = true;
        node.classList.add("dragging");
      }
      const strip = tabsEl.getBoundingClientRect();
      if (e.clientX < strip.left + 24) tabsEl.scrollLeft -= 10;
      else if (e.clientX > strip.right - 24) tabsEl.scrollLeft += 10;

      node.style.transform = "";
      const left = e.clientX - grab;
      const width = node.getBoundingClientRect().width;
      const middle = (el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
      };
      // move the neighbours around the dragged tab, never the dragged tab itself
      let other;
      while ((other = node.nextElementSibling) && left + width > middle(other)) {
        tabsEl.insertBefore(other, node);
      }
      while ((other = node.previousElementSibling) && left < middle(other)) {
        tabsEl.insertBefore(other, node.nextElementSibling);
      }
      const scale = width / node.offsetWidth; // accounts for --ui-zoom
      node.style.transform = `translateX(${(left - node.getBoundingClientRect().left) / scale}px)`;
    };

    const stop = (e) => {
      if (e.pointerId !== down.pointerId) return;
      clearTimeout(timer);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      armed = false;
      if (!dragging) return;
      dragging = false;
      node.classList.remove("dragging");
      node.style.transform = "";
      // keep the array in the same order as the screen
      const order = [...tabsEl.children];
      tabs.sort((a, b) => order.indexOf(a.node) - order.indexOf(b.node));
      tabs.forEach(refreshTitle);
    };

    addEventListener("pointermove", move);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  });
}

/* ---------- tab strip + panes ---------- */

function register(tab, iconHtml) {
  tab.id = ++sequence;
  tab.node = el("div", { class: "tab", role: "tab", tabindex: "-1" });
  tab.node.dataset.kind = tab.kind;
  tab.node.innerHTML =
    `<span class="tab-icon">${iconHtml}</span><span class="tab-title"></span>` +
    `<button class="tab-close" type="button" tabindex="-1" aria-label="Close tab">${icon("close")}</button>`;
  tab.titleEl = tab.node.querySelector(".tab-title");

  tab.node.addEventListener("pointerdown", (event) => {
    if (event.button === 0 && !event.target.closest(".tab-close")) activate(tab.id);
  });
  tab.node.addEventListener("auxclick", (event) => {
    if (event.button === 1) closeTab(tab.id);
  });
  tab.node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") activate(tab.id);
  });
  tab.node.querySelector(".tab-close").addEventListener("click", (event) => {
    event.stopPropagation();
    closeTab(tab.id);
  });

  makeDraggable(tab);

  tabs.push(tab);
  tabsEl.append(tab.node);
  tab.node.animate(
    [{ width: "0px", minWidth: "0px", opacity: 0, offset: 0 }],
    { duration: 200, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)" },
  );
  panesEl.append(tab.pane);
  refreshTitle(tab);
  updateEmpty();
}

function activate(id) {
  activeId = id;
  for (const tab of tabs) {
    const on = tab.id === id;
    tab.node.classList.toggle("active", on);
    tab.node.setAttribute("aria-selected", String(on));
    tab.node.tabIndex = on ? 0 : -1;
    tab.pane.hidden = !on;
  }
  const tab = active();
  if (!tab) return;
  tab.node.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  if (tab.term) {
    requestAnimationFrame(() => {
      fit(tab);
      tab.term.focus();
    });
  }
}

function syncScroll(term) {
  const viewport = term?._core?.viewport; // private xterm API
  if (!viewport) return;
  viewport._lastRecordedBufferLength = -1; // drop the cached size
  viewport.syncScrollArea(true);
}

function fit(tab) {
  try {
    tab.fit.fit();
    syncScroll(tab.term);
  } catch {
    /* pane not visible yet */
  }
}

function updateEmpty() {
  emptyEl.hidden = tabs.length > 0;
}

export function closeTab(id) {
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index < 0) return;
  const [tab] = tabs.splice(index, 1);
  tab.session?.close();
  tab.term?.dispose();
  tab.view?.destroy();
  if (tab.raf) cancelAnimationFrame(tab.raf);
  tab.pane.remove();
  tab.node.remove();
  if (activeId === id) {
    activeId = null;
    const next = tabs[index] ?? tabs[index - 1];
    if (next) activate(next.id);
  }
  updateEmpty();
}

export const closeActiveTab = () => activeId != null && closeTab(activeId);

/* ---------- opening tabs ---------- */

export async function openTerminalTab(distro) {
  await ensureFont();
  const s = getSettings();

  const host = el("div", { class: "terminal-host" });
  const tab = { kind: "terminal", distro, pane: el("div", { class: "pane" }, host), promptPath: null, oscTitle: "" };
  register(tab, distroIcon(distro));
  activate(tab.id);

  const term = new window.Terminal({
    fontFamily: fontStack(s.fontFamily),
    fontSize: s.fontSize,
    fontWeight: s.fontWeight,
    lineHeight: s.lineHeight,
    cursorStyle: s.cursorStyle,
    cursorBlink: s.cursorBlink,
    scrollback: s.scrollback,
    // smoothScrollDuration: 125,
    theme: xtermTheme(),
  });
  const fitAddon = new window.FitAddon.FitAddon();
  term.loadAddon(fitAddon);
  term.open(host);
  term.registerLinkProvider({
    provideLinks(y, callback) {
      const text = term.buffer.active.getLine(y - 1)?.translateToString(true);
      if (!text) return callback(undefined);
      const links = [];
      for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]+/g)) {
        const url = match[0].replace(/[.,;:!?)\]}'"]+$/, "");
        links.push({
          text: url,
          range: { start: { x: match.index + 1, y }, end: { x: match.index + url.length, y } },
          activate: (event, uri) => {
            if (!isMobile && !(event.ctrlKey || event.altKey)) return;
            window.open(uri, "_blank", "noopener,noreferrer");
          },
        });
      }
      callback(links.length ? links : undefined);
    },
  });
  term.onSelectionChange(() => {
    if (getSettings().copyOnSelect && term.hasSelection()) {
      navigator.clipboard?.writeText(term.getSelection()).catch(() => {});
    }
  });
  Object.assign(tab, { term, fit: fitAddon });
  fit(tab);

  term.onTitleChange((title) => {
    tab.oscTitle = cleanTitle(title);
    refreshTitle(tab);
  });
  const scheduleScan = () => {
    if (tab.raf) return;
    tab.raf = requestAnimationFrame(() => {
      tab.raf = 0;
      const path = promptPath(term);
      if (path && path !== tab.promptPath) {
        tab.promptPath = path;
        refreshTitle(tab);
      }
    });
  };
  (term.onWriteParsed ?? term.onRender).call(term, scheduleScan);

  tab.session = startSession(distro, term, { onClose: () => closeTab(tab.id) });
  term.onData((data) => {
    const out = applyModifiers(data);
    if (out) tab.session.input(out);
  });
  term.onResize(({ cols, rows }) => tab.session.resize(cols, rows));
  term.focus();
}

export function openSettingsTab() {
  const existing = tabs.find((tab) => tab.kind === "settings");
  if (existing) return activate(existing.id);

  const view = buildSettingsView();
  const tab = { kind: "settings", view, pane: el("div", { class: "pane" }, view.element) };
  register(tab, icon("settings"));
  activate(tab.id);
}

/* ---------- setup ---------- */

async function applySettings(s) {
  await ensureFont(s);
  for (const tab of terminals()) {
    Object.assign(tab.term.options, {
      fontFamily: fontStack(s.fontFamily),
      fontSize: sizeOf(tab, s),
      fontWeight: s.fontWeight,
      lineHeight: s.lineHeight,
      cursorStyle: s.cursorStyle,
      cursorBlink: s.cursorBlink,
      scrollback: s.scrollback,
      theme: xtermTheme(),
    });
  }
  tabs.forEach(refreshTitle);
  const tab = active();
  if (tab?.term) fit(tab);
}

export function initTabs() {
  onSettings(applySettings);

  new ResizeObserver(() => {
    const tab = active();
    if (!tab?.term) return;
    fit(tab);
    if (isMobile) tab.term.scrollToBottom();
  }).observe(panesEl);

  initMobile(active, zoomActive, activeFontSize);

  let target = 0;
  let lastWheel = 0;
  tabsEl.addEventListener(
    "wheel",
    (event) => {
      if (!event.deltaY || event.deltaX) return;
      event.preventDefault();
      // add up quick wheel notches, so none get lost mid-glide
      if (event.timeStamp - lastWheel > 300) target = tabsEl.scrollLeft;
      lastWheel = event.timeStamp;
      const max = tabsEl.scrollWidth - tabsEl.clientWidth;
      target = Math.max(0, Math.min(max, target + event.deltaY));
      tabsEl.scrollTo({ left: target, behavior: "smooth" });
    },
    { passive: false },
  );

  updateEmpty();
}
