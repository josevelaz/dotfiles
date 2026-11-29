# local-classify

An OpenCode V2 server plugin that registers a `classify` tool for Code Mode.

The tool sends text, JSON, or images to a decision model. You pass a list of questions and get typed answers back in one call. The model evaluates every question in parallel.

## Routing

Text and JSON alone go to `opencode/jev-1.13-free`, which costs nothing.

Image-only and mixed calls go to `opencode-go/jev-1.14` and count toward OpenCode Go usage. Provide `input`, at least one image, or both.

### Images

`images` is an optional array. Each entry carries:

- `mime`: `"image/png"` or `"image/jpeg"`. Each side must be 280 to 1568 pixels.
- `data`: standard padded base64, with no `data:` URL prefix.

## Questions

A question is one of three types:

- `predicate` asks a yes/no question and returns `value` plus `probability`.
- `choice` picks one value from a set and returns `choice`, `confidence`, and per-option `probabilities`.
- `score` rates the input against an ordered rubric and returns a numeric `score`, `confidence`, and per-level `probabilities`.

Each question needs a unique `name` and non-empty `instructions`. If the model cannot answer one question (for example, a refusal), that entry comes back as an `error` answer while the rest still return.

## Output

The tool returns:

- `model`: the model that answered, `opencode/jev-1.13-free` or `opencode-go/jev-1.14`.
- `answers`: an ordered array of typed answers.
- `results`: the same answers keyed by question name.

## Example

```ts
const result = await tools.classify({
  input: "The checkout flow was quick, but the receipt email never arrived.",
  questions: [
    {
      type: "predicate",
      name: "is_negative",
      instructions: "Does the writer report a problem?",
    },
    {
      type: "choice",
      name: "topic",
      instructions: "What is the message mainly about?",
      choices: ["checkout", "email", "pricing"],
    },
    {
      type: "score",
      name: "urgency",
      instructions: "How urgent is this for the writer?",
      levels: ["low", "medium", "high"],
    },
  ],
})
```

### Image example

Use images when the answer depends on what's visible. Replace the sample path with a PNG on your machine.

```ts
const image = Bun.file("/absolute/path/to/chart.png")
const data = Buffer.from(await image.arrayBuffer()).toString("base64")

const result = await tools.classify({
  images: [{ mime: "image/png", data }],
  questions: [
    {
      type: "predicate",
      name: "failure_rate_below_threshold",
      instructions: "Does the chart show a failure rate below 1%?",
    },
  ],
})
return result.results.failure_rate_below_threshold
```

## Setup

```sh
bun install
bun run typecheck
```
