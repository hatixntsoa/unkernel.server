// Machines and shells.
//
// One Linux machine (kernel) is booted per distro, the first time a tab asks
// for it. That first tab shows the boot log and is the machine's console.
// Every further tab of the same distro opens its own shell inside the running
// machine (vm.spawn), so extra tabs open instantly. When the last tab of a
// machine closes, the machine is stopped to free its memory.

import { checkSupport, createKernel, autoMemoryMiB } from "../../vendor/unkernel/web.mjs";

const machines = new Map(); // distro id -> machine
let supportReport = null;

const dim = (text) => `\x1b[2m${text}\x1b[0m`;
const red = (text) => `\x1b[31m${text}\x1b[0m`;

const support = () => (supportReport ??= checkSupport());

function forget(machine) {
  machine.dead = true;
  if (machines.get(machine.distro.id) === machine) machines.delete(machine.distro.id);
}

function bootMachine(distro, sink) {
  const machine = { distro, vm: null, sink, onExit: null, dead: false, sessions: 0, ready: null };

  machine.ready = createKernel({
    distro: distro.image, // undefined boots the tiny built-in base shell (handy for tests)
    memoryMiB: Math.max(autoMemoryMiB().mib, distro.minMemoryMiB ?? 0),
    onOutput: (bytes) => machine.sink?.(bytes), // console output, including the boot log
  }).then((vm) => {
    machine.vm = vm;
    Promise.resolve(vm.exited)
      .then((info) => {
        forget(machine);
        machine.onExit?.(info?.code);
      })
      .catch(() => forget(machine));
    return vm;
  });
  machine.ready.catch(() => forget(machine));
  return machine;
}

function stopMachine(machine) {
  forget(machine);
  machine.ready
    .then((vm) => vm.stop())
    .catch(() => {});
}

/**
 * Connects an xterm Terminal to a shell of `distro`.
 * Returns { input(data), resize(cols, rows), close() }.
 * `onClose` is called when the shell itself ends (the user typed `exit`).
 */
export function startSession(distro, term, { onClose } = {}) {
  let machine = null;
  let vm = null;
  let pty = null;
  let mode = null; // "console" (first tab, boot log) or "pty" (extra tab)
  let counted = false;
  let closed = false;

  const session = {
    input(data) {
      if (mode === "console") vm?.write(data);
      else pty?.write(data).catch(() => {});
    },
    resize(cols, rows) {
      if (mode === "console") vm?.resize(cols, rows);
      else pty?.resize(cols, rows);
    },
    close() {
      if (closed) return;
      closed = true;
      if (mode === "console" && machine) {
        machine.sink = null;
        machine.onExit = null;
      }
      pty?.close().catch(() => {});
      if (counted && machine && --machine.sessions <= 0) stopMachine(machine);
    },
  };

  (async () => {
    const report = await support();
    if (closed) return;
    if (!report.ok) {
      term.write(red("This browser cannot boot the kernel:\r\n") + report.problems.join("\r\n") + "\r\n");
      term.write(dim("\r\nTry Chrome or Edge 137+, Firefox 153+ or Safari 27+.\r\n"));
      return;
    }

    machine = machines.get(distro.id);
    if (!machine || machine.dead) {
      mode = "console";
      term.write(dim(`Booting ${distro.name}: a Linux kernel compiled to WebAssembly, running in this tab...\r\n\r\n`));
      machine = bootMachine(distro, (bytes) => term.write(bytes));
      machine.onExit = (code) =>
        term.write(dim(`\r\n[${distro.name} powered off (exit ${code}). Open a new ${distro.name} tab to boot it again.]\r\n`));
      machines.set(distro.id, machine);
    } else {
      mode = "pty";
      term.write(dim("Opening a new shell..."));
    }
    machine.sessions++;
    counted = true;

    try {
      vm = await machine.ready;
    } catch (error) {
      term.write(red(`\r\nBoot failed: ${error?.message ?? error}\r\n`));
      return;
    }
    if (closed) return;

    if (mode === "console") {
      vm.resize(term.cols, term.rows);
      return;
    }

    try {
      pty = await vm.spawn(undefined, undefined, { cols: term.cols, rows: term.rows });
    } catch (error) {
      term.write(red(`\r\nCould not open a shell: ${error?.message ?? error}\r\n`));
      return;
    }
    if (closed) {
      pty.close().catch(() => {});
      return;
    }

    let first = true;
    pty.output
      .pipeTo(
        new WritableStream({
          write(bytes) {
            if (first) {
              first = false;
              term.write("\x1b[2K\r"); // erase the "Opening a new shell..." hint
            }
            term.write(bytes);
          },
        }),
      )
      .catch(() => {});

    const ended = () => {
      if (!closed) onClose?.();
    };
    pty.ended.then(ended, ended);
  })();

  return session;
}
