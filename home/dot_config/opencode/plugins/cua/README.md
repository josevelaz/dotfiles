# local.cua

Use `tools.cua.*` in OpenCode to inspect and control desktop apps. Load the bundled `cua` skill for the interaction workflow.

The first tool call starts `cua-driver mcp`. Calls share one process and exchange newline-delimited JSON-RPC messages over stdin and stdout. Set `CUA_DRIVER_PATH` to the executable if the plugin cannot find it in the usual locations or on `PATH`.

Run `bun run typecheck` from this directory to check the plugin with strict TypeScript.
