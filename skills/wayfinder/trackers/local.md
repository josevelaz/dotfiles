# Issue tracker: local markdown

Issues for this repo live as markdown files under `.scratch/`.

## Wayfinding operations

- **Map**: `.scratch/<effort>/map.md`, holding the map body.
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, one file per ticket. A `Type:` line holds the ticket type, a `Status:` line holds `open`, `claimed`, or `resolved`, and an `Assignee:` line holds who claimed it.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: files in `.scratch/<effort>/issues/` that are `open` and unblocked, by number.
- **Claim**: set `Status: claimed` and `Assignee:`, and save before any work.
- **Comment**: append under a `## Comments` heading at the bottom of the file.
- **Resolve**: append the resolution under `## Resolution`, then set `Status: resolved`.
- **Unclaim**: set `Status: open` and clear `Assignee:`.