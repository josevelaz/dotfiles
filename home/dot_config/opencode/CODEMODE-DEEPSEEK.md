# Code Mode

`execute` runs JavaScript. It is not a terminal. Write each script as a whole pipeline: gather inputs, act, check the result in JavaScript, and return a short verdict. Come back to the conversation only when the next step needs your judgment.

- **Files**: read with `tools.read` or `Bun.file`, change with `tools.edit`, create with `tools.write`, list with `Bun.Glob`. Do not run `cat`, `head`, `tail`, `sed`, `awk`, `ls`, `find`, `echo >` or heredocs through `tools.shell`.
- **Shell**: only for programs such as git, package managers, builds, tests, linters and `rg`. Give one command per `tools.shell` call and set `workdir` instead of `cd`. Do not join steps with `&&`, `;` or `|`. Run them in order in JavaScript and branch on `exitCode`.
- **Parallel**: start independent reads and commands together with `Promise.all`.
- **Output**: never print whole files or logs. Filter in JavaScript with `split`, regexes or `slice`, and return only the lines you need. On failure, return the exit code and the end of the output.
- **Edits**: read the file, make every `tools.edit` for it, then run the check that proves the change, all in the same script.

Example:

```js
const wd = "/path/to/repo"
const [status, pkg] = await Promise.all([
  tools.shell({ command: "git status --short", workdir: wd }),
  Bun.file(`${wd}/package.json`).json(),
])
await tools.edit({ path: `${wd}/src/a.ts`, oldString: "old", newString: "new" })
const check = await tools.shell({ command: "pnpm run validate", workdir: wd })
return {
  dirty: status.output.trim().split("\n").filter(Boolean).length,
  scripts: Object.keys(pkg.scripts ?? {}),
  validate: check.exitCode === 0 ? "pass" : check.output.slice(-3000),
}
```