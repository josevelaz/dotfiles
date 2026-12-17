# DeepSeek Code Mode

**First call: write the whole procedure.** Decide what evidence answers the request, then write one `execute` that loads inputs, follows references, runs checks, and returns that evidence. A directory listing, a manifest, and a command status are local variables. Consume them before returning.

- For files: open named paths without scouting. Discover unknown paths with `Bun.Glob` or `tools.read`, filter the paths and read them in the same script. Use `Bun.file` for contents. Do not use shell for directory or file inspection.
- For programs: use `tools.shell`; use the exit code for known branches inside the same script. Run independent tool calls with `Promise.all` or `Promise.allSettled`. Apply a known edit and run its verifier together.

For example, a task that requires discovering and summarizing files can do both in one call:

```js
const sources = []
for await (const path of new Bun.Glob("data/*.json").scan(".")) sources.push(path)
const documents = await Promise.all(sources.map(path => Bun.file(path).json()))
return documents.flat().filter(record => record.enabled).map(({ name }) => name).sort()
```

If a referenced endpoint or config path is in a file, compute that path and open it before returning. Return compact facts or a concrete decision point. Before sending code, check that it reaches that end state instead of asking the model to finish deterministic work in another call.