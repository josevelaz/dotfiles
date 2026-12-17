# Build instructions

Adds session instruction entries from Markdown files in `~/.config/opencode`. OpenCode treats each entry like `AGENTS.md`: it joins the initial instructions, and later edits, agent switches or model switches reach the model as instruction updates instead of rewriting the system prompt, so the prompt cache survives.

- `BUILD.md` goes to sessions that run the `build` agent (`build-instructions`). A session with no stored agent counts as `build`, the configured `default_agent`.
- `CODEMODE-DEEPSEEK.md` goes to any session, agent or subagent whose model ID contains `deepseek` (`deepseek-codemode`), to steer it toward Code Mode pipelines instead of shell habits.
- The prompt hook writes the entries before the first model call. The context hook checks the real agent and model on every model call and adds, updates, or removes each entry to match.
- When `execute` is available on a DeepSeek request, the context hook appends a short system reminder to finish predictable tool work in one script.
- Leave a file blank or delete it to turn its entry off.
