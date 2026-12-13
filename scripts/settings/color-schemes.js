import { COLOR_SCHEMES } from "../config/config.js";
import { effectiveScheme, TERM_KEYS } from "../ui/theme.js";
import { el } from "../utils/util.js";

function defaults(id) {
  const probe = el("div", { "data-scheme": id, hidden: true });
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const colors = Object.fromEntries(TERM_KEYS.map((k) => [k, style.getPropertyValue(`--term-${k}`).trim()]));
  probe.remove();
  return colors;
}

export function colorSchemes(view, set, rerender) {
  const settings = view();
  const editing = effectiveScheme(settings);
  const colorsOf = (id) => ({ ...defaults(id), ...view().schemeColors[id] });

  const cards = COLOR_SCHEMES.map(({ id, name }) => {
    const colors = colorsOf(effectiveScheme({ ...settings, colorScheme: id }));
    return el("button", {
      type: "button",
      class: `scheme${settings.colorScheme === id ? " selected" : ""}`,
      style: `background:${colors.background};color:${colors.foreground}`,
      onclick: () => { set("colorScheme", id); rerender(); },
    },
    el("span", { class: "swatches" }, ...TERM_KEYS.slice(4).map((k) => el("i", { style: `background:${colors[k]}` }))),
    name);
  });

  const current = colorsOf(editing);
  const pickers = TERM_KEYS.map((key) => {
    const input = el("input", { type: "color" });
    input.value = current[key];
    input.addEventListener("input", () => {
      const all = view().schemeColors;
      set("schemeColors", { ...all, [editing]: { ...all[editing], [key]: input.value } });
    });
    input.addEventListener("change", rerender);
    return el("label", { class: "color" }, input, key.replaceAll("-", " "));
  });

  const reset = el("button", { type: "button", class: "scheme-reset", onclick: () => {
    const all = { ...view().schemeColors };
    delete all[editing];
    set("schemeColors", all);
    rerender();
  } }, "Reset this scheme's colors");

  return el("div", {},
    el("div", { class: "schemes" }, ...cards),
    el("h2", {}, `Edit colors: ${COLOR_SCHEMES.find((s) => s.id === editing).name}`),
    el("div", { class: "pickers" }, ...pickers),
    reset);
}
