# Platform demulsification — Terminal

Branch: `platform-demulsification` · PR target: `main`

[Shared tracker](https://github.com/orqella/orqella/blob/platform-demulsification/docs/platform-demulsification/README.md) ·
[Full plan](https://github.com/orqella/orqella/blob/platform-demulsification/docs/platform-demulsification/PLAN.md)

This is the long-running research, prototyping, development, integration and
completion branch for this repository. Status: prepared; awaiting the owner's
implementation `/goal`.

## Responsibilities

- M2/M5: retain terminal view state and implement scoped attachment metadata
  through the agreed checkpoint/restore contract.
- M3: independent-window hosting, multiple views and machine-stable shortcuts.
- Distinguish a recoverable socket interruption from a terminated PTY or lost
  sidecar. Reattach only to the correct still-live module-owned session.
- Preserve mobile input and existing session/tab behavior.

PTY lifecycle belongs to this module, not Core. Never replay terminal input
after an ambiguous connection failure, or imply a dead process was restored.
Terminal remains local to its selected machine.

## Completion evidence

Exercise Home closure, interruption, two views, renderer loss and sidecar
restart, recording attachment identity and input delivery. Coordinate the
Surface Host and checkpoint contracts with Core/Kit.
