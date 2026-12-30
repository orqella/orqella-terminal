<p align="center">
  <a href="https://orqella.io">
    <img src="logo.png" alt="Orqella" width="96">
  </a>
</p>

<h1 align="center">Terminal</h1>

<p align="center">
  <a href="https://orqella.io">Website</a> ·
  <a href="https://github.com/orqella/orqella#install">Quick start</a> ·
  <a href="https://github.com/orqella/orqella#modules">Modules</a> ·
  <a href="https://github.com/orqella/orqella#desktop-client">Desktop client</a> ·
  <a href="https://orqella.io/docs/">Documentation</a>
</p>

![The Terminal module with two tabs and a running test suite](docs/screenshot.png)

A persistent local terminal for Orqella with a mobile-first tabbed UI built
around xterm.js.

## What it does

- Starts real PTYs for local shells on Linux, macOS, and Windows.
- Keeps tabs alive when the page closes, the phone locks, or the connection
  drops. Reopening the page replays recent output and reattaches.
- Supports multiple local tabs from a compact top bar and a Termius-style mobile
  key bar (Esc, Tab, arrows, Ctrl/Alt, common symbols, paste, keyboard).
- Uses the selected Orqella theme for chrome and terminal colors. The module
  loads `/assets/theme.css` and `/assets/module.css`, then its own CSS for
  terminal-specific layout.

## Install

```bash
orqella module install https://github.com/orqella/orqella-terminal
```

Then open **Terminal** from the dashboard sidebar, or enable it in
**Settings → Modules**, select **Terminal**.

The sidecar declares Python 3.9+ and `backend/requirements.txt`. Orqella finds
a compatible interpreter, creates the module's managed virtual environment on
first start, and installs `pywinpty` there on Windows. Linux and macOS use the
standard-library `pty` module and need no extra packages. If Python is missing,
the module shows a setup error with an install hint instead of failing silently.

## Tabs

Each tab is an independent local shell on the machine running the daemon. Tabs
are not saved across a daemon restart, but they stay attached while the page is
closed. Create a tab with **＋**; close it from the tab strip or the menu. The
page uses its own confirmation dialog because module iframes cannot use the
browser's native `confirm()` modal.

On a host with device-local view recovery, reload restores this view's tab
selection and reattaches only matching surviving sessions. An ended session
stays ended; recovery does not create a replacement shell or replay input.
Paste-sheet edits are checkpointed separately from the PTY. **Saved pastes**
lets you review them without inserting anything, including pastes whose
insertion was unconfirmed. **Discard saved pastes** clears those drafts.
Storage failures remain visible and keep the live view usable.

With an instance-tabs Dashboard, **＋** offers the machines running this
version of Terminal. If only one is available, it opens a tab directly.
Each machine runs its own shell and handles its own keyboard input, output,
preferences and close confirmation. The shared tab strip belongs to the
dashboard. Leaving the page detaches the views; open Terminal on the machine
that owns a shell to reattach later. Older dashboards use local tabs.

For a Home Screen icon, select **Add to Home Screen → Choose machines**
in Orqella and review each copy. On a compatible hub, **＋** offers only
those machines. A **This machine only** icon keeps its local tabs. To change
an existing group, use **Add to Home Screen → Manage**.

## Mobile

- The terminal page is fixed-height and avoids body scrolling.
- The key bar is mobile-only, sits above the on-screen keyboard, and respects
  safe areas. It keeps Esc, Tab, Ctrl/Alt, arrows, and the keyboard toggle.
- Tap **Ctrl**, then type **c** on the phone keyboard to interrupt a running
  command. **Alt** works the same way. You can combine the toggles or tap an
  active toggle again to cancel it. They reset after one key, on paste, or
  when the shell disconnects.
- The ⌨ key toggles the on-screen keyboard; it does not only summon it.
- The **⋯** palette adds navigation/function keys and actions such as Paste,
  Copy, Select all, Clear, font sizing, Fit, Reconnect, and Close tab.
- Long-press terminal text to select a word, then drag to extend the selection.
  Use the selection bar to copy or dismiss it. **Select text** is also available
  in the palette.
- Use **Fit** after rotating, changing font size, or opening the keyboard.
- Copy/paste uses the clipboard where the WebView allows it. If the clipboard
  API is unavailable, the page opens an in-page paste/copy sheet instead of
  using a native browser prompt, which sandboxed module frames block.
- Set **Close idle tabs after** in Settings to reclaim shells that have no
  browser attached; 0 keeps them until you close them.
- The key bar is hidden on desktop; desktop keyboards and mouse selection use
  the normal terminal behavior.

## Security

This module runs unsandboxed (`backend.sandbox = false`) because it must spawn
the user's shell and PTY. Treat it like any local terminal. The sidecar strips
the Orqella module token from the child environment. It binds only loopback and
authenticates both HTTP and WebSocket requests with the module token supplied by
the daemon. The page adds a short-lived per-sidecar WS token to the WebSocket
query string; it rotates on restart and is never the module token. On
SIGTERM/SIGINT the sidecar closes every PTY and shell; this keeps daemon
restarts from leaving terminal children behind.

## Vendored UI

xterm.js 5.5.0, its base stylesheet, and the fit, web-links, and Unicode 11
addons are vendored under `ui/vendor/xterm` under their MIT licenses. No CDN is
used. The page loads the vendored xterm stylesheet before the Terminal
stylesheet so xterm's helper and measurement elements stay hidden and its
screen/viewport layout is correct.
