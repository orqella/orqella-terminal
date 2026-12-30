# Platform demulsification — Terminal

Branch: `platform-demulsification` · PR target: `main`

[Shared tracker](https://github.com/orqella/orqella/blob/platform-demulsification/docs/platform-demulsification/README.md) ·
[Full plan](https://github.com/orqella/orqella/blob/platform-demulsification/docs/platform-demulsification/PLAN.md)

This is the long-running research, prototyping, development, integration and
completion branch for this repository. Status: implementation in progress.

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

## Device-local recovery evidence

Implemented `terminal.view` checkpoints for session IDs/creation identities,
active selection and paste-sheet drafts. Restored views reattach matching
sessions only. Missing/replaced sessions stay empty without auto-start.
Saved pastes remain reviewable, including uncertain insertion; they are never
inserted by restoration. PTY input/output streams are not checkpointed.

Validation: 20 backend tests and 5 Chromium continuity tests passed, along with
syntax/module validation. A separate packaged-Kit/real-daemon journey passed:
two surviving PTYs, reload to the selected session, no additional session
creation, then both sessions ended externally and reload stayed empty.
The test compares session IDs rather than shell-controlled OSC titles.

Native independent ownership, durable renewal and physical-phone acceptance
remain open.
