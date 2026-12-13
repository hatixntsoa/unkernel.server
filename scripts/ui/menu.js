// The dropdown under the new-tab chevron (Windows Terminal style).
// items: { icon, label, shortcut, bold, onSelect } or { separator: true }

import { $, el } from "../utils/util.js";

const menuEl = $("#menu");
let anchorEl = null;
let stopListening = null;

export const isMenuOpen = () => !menuEl.hidden;

export function closeMenu({ restoreFocus = false } = {}) {
  if (menuEl.hidden) return;
  menuEl.hidden = true;
  menuEl.replaceChildren();
  stopListening?.();
  stopListening = null;
  anchorEl?.setAttribute("aria-expanded", "false");
  if (restoreFocus) anchorEl?.focus();
  anchorEl = null;
}

export function toggleMenu(anchor, items) {
  if (isMenuOpen() && anchorEl === anchor) closeMenu({ restoreFocus: true });
  else openMenu(anchor, items);
}

function openMenu(anchor, items) {
  closeMenu();
  anchorEl = anchor;
  anchor.setAttribute("aria-expanded", "true");

  menuEl.replaceChildren(
    ...items.map((item) => {
      if (item.separator) return el("div", { class: "menu-sep", role: "separator" });
      const button = el(
        "button",
        { class: `menu-item${item.bold ? " default" : ""}`, role: "menuitem", type: "button" },
        el("span", { class: "mi-icon" }),
        el("span", { class: "mi-label" }, item.label),
        el("span", { class: "mi-key" }, item.shortcut ?? ""),
      );
      button.firstChild.innerHTML = item.icon ?? "";
      button.addEventListener("click", () => {
        closeMenu();
        item.onSelect?.();
      });
      return button;
    }),
  );

  menuEl.hidden = false;

  // Place it under the button group, kept inside the window.
  const anchorBox = (anchor.closest("#newtab-group") ?? anchor).getBoundingClientRect();
  const width = menuEl.offsetWidth;
  menuEl.style.left = `${Math.max(8, Math.min(anchorBox.left, innerWidth - width - 8))}px`;
  menuEl.style.top = `${anchorBox.bottom + 4}px`;

  const buttons = () => [...menuEl.querySelectorAll(".menu-item")];
  buttons()[0]?.focus();

  const onPointerDown = (event) => {
    if (!menuEl.contains(event.target) && !anchor.contains(event.target)) closeMenu();
  };
  const onKeyDown = (event) => {
    const list = buttons();
    const index = list.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu({ restoreFocus: true });
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      list[(index - 1 + list.length) % list.length]?.focus();
    } else if (event.key === "Tab") {
      closeMenu();
    }
  };
  const onDismiss = () => closeMenu();

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("keydown", onKeyDown, true);
  addEventListener("resize", onDismiss);
  addEventListener("blur", onDismiss);
  stopListening = () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("keydown", onKeyDown, true);
    removeEventListener("resize", onDismiss);
    removeEventListener("blur", onDismiss);
  };
}
