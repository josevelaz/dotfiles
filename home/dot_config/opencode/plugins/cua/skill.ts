export const CUA_SKILL_ID = "cua"
export const CUA_SKILL_NAME = "cua"
export const CUA_SKILL_DESCRIPTION = "How to drive native desktop apps with tools.cua.*: window handles, background snapshots with refs, acting, waiting, verifying, and closing windows. Read before using tools.cua.*."

export const CUA_SKILL_CONTENT = `# Native desktop apps

\`tools.cua.*\` uses \`cua-driver\` in the background by default. If \`status\` reports missing permissions or a missing driver binary, show the user \`nextStep\` and wait.

On macOS with OmniWM, \`open\` and \`attach\` move the selected window to workspace \`10\` so it stays out of your way. Press \`Ctrl+0\` to watch. Pass \`workspace: false\` to keep it in place or \`workspace: "8"\` to choose another workspace. Use \`windows({ action: "move", window, workspace: "10" })\` to move it later.

The agent cursor stays visible by default. It glides to the window center and then to each click, fill, type or scroll target when coordinates or a ref with a frame are available. Zoom clicks skip the glide. Use \`session({ action: "status" })\` to inspect \`cursorState\` or \`session({ action: "start", cursor: true, showBadge: true, style: "signature_arc", timing: "steady", idleHideMs: 0 })\` to adjust a running session.

1. **Choose a window.** Launch the app with \`windows({ action: "open", app, id? })\`. For an existing window, use \`windows({ action: "list" })\` then \`windows({ action: "attach", ... })\`. Pass the returned \`window\` handle to every window tool.
2. **Inspect.** Call \`snapshot({ window })\` before acting. Use refs like \`e1\` and \`e2\` from the latest snapshot. A \`wait_for\` read also refreshes refs. Rows without refs are display-only. Each new snapshot expires all previous refs, even if the same numbers appear again.
3. **Act.** Use \`click\`, \`fill\`, \`type\`, \`press\`, \`scroll\` or \`drag\`. Prefer refs: background Accessibility actions work even on hidden windows. Only for canvases or custom controls missing from the Accessibility tree, use \`screenshot\` and coordinates (x, y). Zoom with \`clip\` if needed.
4. **Verify.** Snapshot again after UI changes. Use \`snapshot({ window, delta: true })\` to see only changes. Confirm each important result with a snapshot, \`wait_for\` or a screenshot.
5. **Finish.** Close windows you opened with \`windows({ action: "close", window })\`. To remove the agent cursor early, call \`session({ action: "end" })\`.

In Code Mode, chain open, snapshot, actions, \`wait_for\` and a verifying snapshot in one \`execute\` script. Await each step and choose refs from its results.`
