# Issue tracker: GitHub

Tickets are GitHub issues in `<owner>/<repo>`. Use the `gh` CLI from the repository root: `gh issue view <n> --comments`, `gh issue list`, `gh issue comment <n>`, `gh issue create`.

- An issue's body is its spec; build its acceptance criteria and respect its "Out of scope" list.
- Name the branch after the issue number and put `Refs #<n>` in the commit footer.
- If an issue has gaps, contradictions or unknowns, comment on it and ask before building. Close or relabel issues only when asked.
