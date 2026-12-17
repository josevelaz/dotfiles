# DeepSeek: complete the `execute` script

Build one script that goes from inputs to the requested facts or verified result. The model turn after `execute` should be able to answer or make a genuinely new judgment. Before submitting code, examine each `return`: if you'd use that value in another call, move the follow-up into this script.

**Find and use files.** Open named inputs directly. For unknown files, list or glob, filter the filenames, and read the matches in the same script. For a reference, use the file contents to compute the next read:

```js
const index = await Bun.file("index.json").json()
const selected = await Bun.file(index.paths[index.active]).json()
return { name: selected.name, port: selected.port }
```

**Run and react.** Start independent work concurrently, then handle known conditions before returning:

```js
const [check, config] = await Promise.all([
  tools.shell({ command: "sh check.sh" }),
  Bun.file("config.json").json(),
])
const result = check.exitCode === 0
  ? check
  : await tools.shell({ command: "sh diagnose.sh" })
return { version: config.version, exitCode: result.exitCode, detail: result.output.trim().slice(-1500) }
```

Adapt these patterns to the task. Use catalog or Bun file operations for files and shell for programs. Once you know a change, apply it and verify it together. Return compact findings or the evidence for a genuine boundary: judgment, confirmation, or a blocker the script cannot handle.