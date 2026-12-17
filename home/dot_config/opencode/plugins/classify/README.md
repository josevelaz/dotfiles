# local-classify

An OpenCode V2 server plugin that registers a `classify` tool for Code Mode.

The tool sends text, JSON, images, PDFs, audio, or video to a decision model. You pass a list of questions and get typed answers back in one call. The model evaluates every question in parallel.

## Model

Calls go to `opencode-go/gemini-decision-2` and count toward OpenCode Go usage. Provide `input`, at least one file, or both. A call takes up to 1000 questions.

### Fallback

When `opencode-go/gemini-decision-2` fails, the tool falls back to `vercel/baseten/bison-1` through Vercel AI Gateway. Bison-1 meets the team's Zero Data Retention policy and scores 75.9 on the Artificial Analysis Decision Index, against 79 for Gemini Decision 2.

Bison-1 runs only when the call fits its limits:

- Files: none, or only `image/png`, `image/jpeg`, and `image/webp`.
- Answer options: at most 512 across all questions. A predicate counts as two, a choice as its number of choices, and a score as its number of levels.

A cancelled call does not fall back. When every model fails or is skipped, the error lists each model's reason.

### Files

`files` is an optional array. Each entry carries:

- `mime`: one of the types below.
- `data`: standard padded base64, with no `data:` URL prefix.
- `name`: an optional file name.

Supported types:

- Images: `image/png`, `image/jpeg`, `image/webp`, `image/heic`, `image/heif`.
- Documents: `application/pdf`.
- Audio: `audio/wav`, `audio/mp3`, `audio/mpeg`, `audio/aiff`, `audio/aac`, `audio/ogg`, `audio/flac`.
- Video: `video/mp4`, `video/mpeg`, `video/mov`, `video/quicktime`, `video/avi`, `video/x-flv`, `video/mpg`, `video/webm`, `video/wmv`, `video/3gpp`.

## Questions

A question is one of three types:

- `predicate` asks a yes/no question and returns `value` plus `probability`.
- `choice` picks one value from a set and returns `choice`, `confidence`, and per-option `probabilities`.
- `score` rates the input against an ordered rubric and returns a numeric `score`, `confidence`, and per-level `probabilities`.

Each question needs a unique `name` and non-empty `instructions`. If the model cannot answer one question (for example, a refusal), that entry comes back as an `error` answer while the rest still return.

## Output

The tool returns:

- `model`: the model that answered: `opencode-go/gemini-decision-2` or `vercel/baseten/bison-1`.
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

### File example

Use files when the answer depends on what's visible or audible. Replace the sample path with a PNG on your machine.

```ts
const image = Bun.file("/absolute/path/to/chart.png")
const data = Buffer.from(await image.arrayBuffer()).toString("base64")

const result = await tools.classify({
  files: [{ mime: "image/png", data }],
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
