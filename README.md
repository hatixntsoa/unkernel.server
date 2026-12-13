<div align="center">

# Unkernel Server

<p align="center">
 <img height="100" src="https://raw.githubusercontent.com/hatixntsoa/unkernel.server/master/assets/images/linux.png"/>
</p>

A real **Linux machine in your browser tab**: boot Debian or Alpine, open tabs and run a shell, with no server, no cloud VM and nothing to install.

[![Live demo](https://img.shields.io/badge/live-demo-2ea44f?logo=googlechrome&logoColor=white)](https://unkernel.hatixntsoa.me)
[![Powered by Unkernel](https://img.shields.io/badge/powered%20by-unkernel-6f42c1?logo=linux&logoColor=white)](https://github.com/pithings/unkernel)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?logo=webassembly&logoColor=white)
![JavaScript](https://img.shields.io/badge/vanilla-JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Distros](https://img.shields.io/badge/distros-Debian%2013%20%7C%20Alpine%203.24-A81D33?logo=debian&logoColor=white)
![Browsers](https://img.shields.io/badge/browsers-Chrome%20137%2B%20%7C%20Firefox%20153%2B%20%7C%20Safari%2027%2B-blue)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE.md)

---

## Table of contents

[Overview](#overview) |
[Highlights](#highlights) |
[How it works](#how-it-works) |
[Requirements](#requirements) |
[Setup](#setup) |
[Run locally](#run-locally) |
[Usage](#usage) |
[Deployment](#deployment) |
[Project structure](#project-structure) |
[Adding a machine](#adding-a-machine) |
[Limitations](#limitations) |
[Troubleshooting](#troubleshooting) |
[Upgrading Unkernel](#upgrading-unkernel) |
[Contributing](#contributing) |
[Credits and licenses](#credits-and-licenses)

</div>

## Overview

`unkernel.server` is a static web app that runs real Linux entirely on the visitor’s device. The kernel is compiled to WebAssembly by [pithings/unkernel](https://github.com/pithings/unkernel). This repository provides the experience around it: a terminal interface inspired by Windows Terminal, with tabs, profiles and settings.

It is plain HTML, CSS and JavaScript. There is no framework, no bundler, no build step and no backend, so any static host that supports HTTP range requests can serve it.

## Highlights

- **Real Linux**: Debian 13 and Alpine 3.24 on a real kernel, not a simulated shell.
- **Private by design**: the machine runs on your device, and what you type is not sent to a server.
- **Fast extra tabs**: new tabs open a shell inside the machine that is already running.
- **Familiar interface**: curved tabs, a split new-tab button, drag-to-reorder and Windows 11 style motion.
- **Customizable**: themes, editable color schemes, fonts, cursor and window padding.
- **Touch friendly**: tabs can be reordered with a finger as well as a mouse.
- **Simple to host**: deploys to GitHub Pages with a single workflow.

## How it works

```mermaid
flowchart LR
  subgraph TAB["🌐 Your browser tab"]
    direction LR
    UI("🗂️ <b>Interface</b><br/>tabs · menu · settings")
    X("⌨️ <b>Terminal</b><br/>xterm.js")
    S("🔌 <b>Sessions</b><br/>machine.js")
    K("🐧 <b>Linux kernel</b><br/>unkernel.wasm")
    UI -->|opens| X
    X <-->|input · output| S
    S <-->|console · pty| K
  end

  D[("💿 <b>Distro images</b><br/>Debian · Alpine")]
  K -.->|HTTP range requests| D

  classDef ui fill:#dbeafe,stroke:#3b82f6,stroke-width:2px,color:#1e3a8a
  classDef term fill:#ede9fe,stroke:#8b5cf6,stroke-width:2px,color:#4c1d95
  classDef session fill:#fef3c7,stroke:#f59e0b,stroke-width:2px,color:#78350f
  classDef kernel fill:#dcfce7,stroke:#22c55e,stroke-width:2px,color:#14532d
  classDef disk fill:#ffe4e6,stroke:#f43f5e,stroke-width:2px,color:#881337

  class UI ui
  class X term
  class S session
  class K kernel
  class D disk

  style TAB fill:transparent,stroke:#8b949e,stroke-width:1.5px,stroke-dasharray:6 4
```

1. The first tab of a distribution boots its own kernel and shows the boot log. That tab is the machine’s console.
2. Every further tab of the same distribution opens a new shell in the running machine, so it appears almost instantly.
3. Closing the last tab of a machine stops it and frees its memory.
4. The root file system is a read-only image, fetched in pieces as the guest reads it. Changes live in memory and are lost on reload.

## Requirements

### To use the app

| Browser | Minimum version |
| --- | --- |
| Chrome, Edge | 137 |
| Firefox | 153 |
| Safari | 27 |

### To set up and deploy

| Dependency | Purpose |
| --- | --- |
| `git` | Clone and publish the repository |
| `curl`, `tar` | Download and unpack the runtime files |
| Node.js with `npm` | Fetch packages and run a local server |
| [`gh`](https://cli.github.com) (optional) | Configure GitHub Pages from the terminal |

The setup commands are written for Bash or Zsh. On Windows, use WSL or Git Bash.

## Setup

A fresh clone that already contains `vendor/`, `distros/` and `assets/fonts/` can go straight to [Run locally](#run-locally). Otherwise, run these steps from the project root, in the same shell session.

### 1. Clone the repository

```bash
git clone https://github.com/hatixntsoa/unkernel.server.git
```

```bash
cd unkernel.server
```

### 2. Prepare folders and pin the version

```bash
export UNKERNEL_VERSION=0.3.0-261211-8c60aa6
export TMP_DIR=$(mktemp -d)
mkdir -p vendor/unkernel vendor/xterm distros assets/fonts
```

The kernel and the distro images must come from the **same release**.

### 3. Vendor the Unkernel SDK

```bash
npm pack "unkernel@$UNKERNEL_VERSION" --pack-destination "$TMP_DIR"
```

```bash
tar -xzf "$TMP_DIR/unkernel-$UNKERNEL_VERSION.tgz" -C "$TMP_DIR"
```

```bash
cp -r "$TMP_DIR/package/dist/." vendor/unkernel/
cp "$TMP_DIR/package/"{LICENSE,LICENSE-MIT,THIRD-PARTY.md} vendor/unkernel/
```

Remove the Node entry points and the GPU renderers, which this app does not use:

```bash
rm vendor/unkernel/{cli.mjs,cli.d.mts,node.mjs,node.d.mts,virgl.mjs,virgl.wasm,kwvk-naga.wasm}
```

> **Why not `npm install unkernel`?** The package requires Node.js 24.20 or newer. On older versions, npm silently installs an empty `0.0.0` placeholder. `npm pack` with an exact version avoids this.

### 4. Vendor xterm.js

```bash
npm pack @xterm/xterm@5.5.0 @xterm/addon-fit@0.10.0 --pack-destination "$TMP_DIR"
```

```bash
tar -xzOf "$TMP_DIR/xterm-xterm-5.5.0.tgz" package/lib/xterm.js > vendor/xterm/xterm.js
tar -xzOf "$TMP_DIR/xterm-xterm-5.5.0.tgz" package/css/xterm.css > vendor/xterm/xterm.css
tar -xzOf "$TMP_DIR/xterm-xterm-5.5.0.tgz" package/LICENSE > vendor/xterm/LICENSE
tar -xzOf "$TMP_DIR/xterm-addon-fit-0.10.0.tgz" package/lib/addon-fit.js > vendor/xterm/addon-fit.js
```

### 5. Download the distro images

```bash
export RELEASE=https://github.com/pithings/unkernel/releases/download/v$UNKERNEL_VERSION
```

```bash
curl -fL -o distros/alpine.erofs "$RELEASE/alpine.erofs"
```

```bash
curl -fL -o distros/debian.erofs "$RELEASE/debian.erofs"
```

Verify the downloads (on macOS, use `shasum -a 256 -c`):

```bash
sha256sum -c <<'SUMS'
562fe5903b78ff621cb06ba89c16a07a62eb951fbbad3a2873975a09541c28bc  distros/alpine.erofs
15c80aff5089bf6cbcd82964bcecafa1bea5086aa526170bcbd4974b947cdf78  distros/debian.erofs
SUMS
```

### 6. Download the terminal font

```bash
curl -fL -o assets/fonts/FiraCodeNerdFont-Retina.ttf https://raw.githubusercontent.com/ryanoasis/nerd-fonts/v3.4.0/patched-fonts/FiraCode/Retina/FiraCodeNerdFont-Retina.ttf
```

### 7. Clean up

```bash
rm -rf "$TMP_DIR"
```

### 8. Verify

```bash
ls -lh vendor/unkernel vendor/xterm distros assets/fonts
```

To start again from scratch, remove the downloaded files and repeat the steps:

```bash
rm -rf vendor/unkernel vendor/xterm distros/*.erofs assets/fonts/*.ttf
```

## Run locally

```bash
npx http-server@14.1.1 . -p 8080 -c-1
```

Open <http://localhost:8080>. The `-c-1` flag disables caching, so edits show on reload.

> Do not use `python3 -m http.server`. It does not support HTTP range requests, and the machines fail to boot.

## Usage

The default profile (Debian) boots when the page opens. The first boot of a machine prints the kernel log, then drops you at a shell prompt.

```bash
cat /etc/os-release
```

```bash
uname -a
```

### Tabs

| Action | How |
| --- | --- |
| New tab with the default profile | `+` button or `Alt+Shift+T` |
| Pick a profile | Arrow next to `+`, or `Alt+Shift+1` / `2` |
| Reorder | Drag a tab with mouse or touch |
| Close | `×`, middle click or `Alt+Shift+W` |
| Settings | New-tab menu or `Alt+,` |
| Zoom the terminal | `Ctrl` or `Alt` with `+`, `-` or `0` |

### Settings

Press **Save changes** to apply. Settings are stored in the browser’s `localStorage`.

| Page | Options |
| --- | --- |
| Startup | Default profile |
| Interaction | Copy on select |
| Appearance | Light, dark or browser theme; interface font and size; tab title |
| Color schemes | Match the theme, Winux Dark, Winux Light or Campbell, with a color editor |
| Defaults | Font, size, weight, line height, cursor, padding, scrollbar and history size |
| Actions | Keyboard shortcut reference |

## Deployment

The workflow in `.github/workflows/pages.yml` publishes the repository as it is. Everything the app loads, including `vendor/`, `distros/` and `assets/`, must therefore be committed.

GitHub warns about files over 50 MB and rejects files over 100 MB. The Debian image is about 75 MB, so it is accepted with a warning.

### 1. Commit and push

```bash
git add -A
git commit -m "chore: vendor runtime and distro images"
git push
```

### 2. Set GitHub Pages to deploy from Actions

For a repository without Pages enabled:

```bash
gh api -X POST repos/hatixntsoa/unkernel.server/pages -f build_type=workflow
```

If Pages is already enabled:

```bash
gh api -X PUT repos/hatixntsoa/unkernel.server/pages -f build_type=workflow
```

### 3. Run the deployment

The workflow is triggered manually:

```bash
gh workflow run pages.yml
```

```bash
gh run watch
```

### 4. Configure the custom domain

At your DNS provider, add this record. On Cloudflare, set it to **DNS only**.

| Type | Name | Target |
| --- | --- | --- |
| CNAME | `unkernel` | `hatixntsoa.github.io` |

```bash
gh api -X PUT repos/hatixntsoa/unkernel.server/pages -f cname=unkernel.hatixntsoa.me
```

Once GitHub has issued the certificate:

```bash
gh api -X PUT repos/hatixntsoa/unkernel.server/pages -F https_enforced=true
```

### 5. Verify range requests

```bash
curl -s -o /dev/null -w "%{http_code}\n" -r 0-99 https://unkernel.hatixntsoa.me/distros/alpine.erofs
```

The expected output is `206`.

## Project structure

```text
unkernel.server/
├── index.html                  Page shell and early theme loading
├── assets/
│   ├── fonts/                  Terminal font
│   ├── icons/                  Favicon and distro icons
│   └── images/                 Image assets
├── distros/                    Read-only root file system images
├── scripts/
│   ├── main.js                 Entry point, menu and shortcuts
│   ├── config/
│   │   ├── config.js           Default settings, limits and options
│   │   └── machines.json       Machine profiles
│   ├── machines/machine.js     Kernel boot and shell sessions
│   ├── settings/               Settings store, view and color editor
│   ├── ui/                     Tabs, menu, icons and theme
│   └── utils/util.js           DOM helpers
├── styles/                     Layout, colors, tabs, settings and scrollbars
├── vendor/
│   ├── unkernel/               Kernel and browser SDK
│   └── xterm/                  Terminal emulator
├── .github/workflows/pages.yml GitHub Pages deployment
├── .nojekyll                   Keeps _chunks/ on branch deployments
├── LICENSE.md
└── README.md
```

## Adding a machine

Profiles live in `scripts/config/machines.json`. The menu and `Alt+Shift+<number>` shortcuts follow their order.

```json
{
  "id": "alpine",
  "name": "Alpine",
  "image": "./distros/alpine.erofs",
  "minMemoryMiB": 128,
  "icon": "assets/icons/alpine.svg"
}
```

| Field | Meaning |
| --- | --- |
| `id` | Unique identifier, also used to share one machine between tabs |
| `name` | Label in the menu and on tabs |
| `image` | Path to the root file system image |
| `minMemoryMiB` | Lowest guest memory the profile is given |
| `icon` | SVG shown on the tab and in the menu |

## Limitations

- **No persistence.** Every machine starts fresh after a reload.
- **No guest networking.** Package installation from inside the machine does not work.
- **One CPU.** Multi-CPU boot needs cross-origin isolation headers, which GitHub Pages cannot send.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `node_modules/unkernel` holds only `package.json` | Follow [step 3](#3-vendor-the-unkernel-sdk) instead of `npm install` |
| `server does not support Range requests` | Serve with `http-server`, not Python’s server |
| Boot fails after upgrading | Download the SDK and both images from the same release |
| Changes do not appear | Hard-reload, or disable the cache in DevTools |

## Upgrading Unkernel

```bash
npm view unkernel version
```

Set `UNKERNEL_VERSION` to that value and repeat setup steps 2, 3, 5 and 7. Take the new checksums from the release’s `distros.json`, then test locally before deploying.

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch.

   ```bash
   git checkout -b feature/my-change
   ```

2. Test locally in at least one supported browser.
3. Keep changes small, and match the existing style: plain ES modules, no build step.
4. Commit, push and open a pull request.

   ```bash
   git push -u origin feature/my-change
   ```

## Credits and licenses

The Linux kernel, the WebAssembly port and the distro images are the work of [Unkernel](https://github.com/pithings/unkernel) and its upstream projects. The terminal is [xterm.js](https://xtermjs.org).

The code in this repository is released under the [MIT License](LICENSE.md). Vendored components and images keep their own licenses, including GPL-2.0 for the kernel. See Unkernel’s [THIRD-PARTY.md](https://github.com/pithings/unkernel/blob/main/THIRD-PARTY.md).
