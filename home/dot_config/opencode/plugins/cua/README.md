# local.cua

Use `tools.cua.*` in OpenCode to inspect and control desktop apps. Load the bundled `cua` skill for the interaction workflow.

The first tool call starts `cua-driver mcp`. Calls share one process and exchange newline-delimited JSON-RPC messages over stdin and stdout. Set `CUA_DRIVER_PATH` to the executable if the plugin cannot find it in the usual locations or on `PATH`.

On macOS with OmniWM, `open` and `attach` move the selected window to workspace `10` so it stays out of your way. Press `Ctrl+0` to watch. Pass `workspace: false` to keep it in place or `workspace: "8"` to choose another workspace. Use `windows({ action: "move", window, workspace: "10" })` to move it later.

The agent cursor stays visible by default. It glides to the window center and then to each click, fill, type or scroll target when coordinates or a ref with a frame are available. Zoom clicks skip the glide. Use `session({ action: "status" })` to inspect `cursorState` or `session({ action: "start", cursor: true, showBadge: true, style: "signature_arc", timing: "steady", idleHideMs: 0 })` to adjust a running session.

Set `CUA_OMNIWM_WORKSPACE` to change the default or `OMNIWMCTL_PATH` to select the CLI. The response gives the requested `workspace` and an `omniwm` result with `moved` or a `skipped` reason. CUA still works without OmniWM.

Run `bun run typecheck` from this directory to check the plugin with strict TypeScript.
