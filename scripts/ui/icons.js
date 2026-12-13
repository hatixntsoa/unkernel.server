// SVG icons. Interface icons use currentColor so they follow the theme.
// The distro icons below are simple original badges, not the official logos.
// To use an official logo, save its SVG in assets/icons/ and set `iconUrl`
// on that distro in config.js.

const ui = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

/** A cog: an outline with `teeth` teeth, plus a hole. */
function gearPath(teeth = 8, outer = 10, inner = 7.6) {
  const step = (Math.PI * 2) / teeth;
  const points = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    for (const [offset, radius] of [[0.08, inner], [0.2, outer], [0.46, outer], [0.58, inner]]) {
      const angle = a + offset * step;
      points.push(`${(12 + radius * Math.cos(angle)).toFixed(2)} ${(12 + radius * Math.sin(angle)).toFixed(2)}`);
    }
  }
  return `<path d="M${points.join("L")}Z"/><circle cx="12" cy="12" r="3"/>`;
}

const UI_ICONS = {
  plus: ui('<path d="M12 5v14M5 12h14"/>'),
  chevron: ui('<path d="m7 9.5 5 5 5-5"/>'),
  close: ui('<path d="M7 7l10 10M17 7 7 17"/>'),
  settings: ui(gearPath()),
  info: ui('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/>'),
  sun: ui('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>'),
  moon: ui('<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2z"/>'),
  terminal: ui('<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17"/>'),
};


export const icon = (name) => UI_ICONS[name] ?? UI_ICONS.terminal;

export function distroIcon(distro) {
  if (distro.icon) return `<img src="${distro.icon}" alt="" />`;
  return UI_ICONS.terminal;
}
