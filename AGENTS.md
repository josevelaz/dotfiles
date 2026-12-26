AGENTS Guidelines for repo agents

Layout (chezmoi):
- This repo is a chezmoi source tree, and every save syncs to all machines. Load the `chezmoi` skill before changing anything here.

Repo-specific rules:
- Respect .gitignore and submodule configs.
- If .cursor/rules or .cursorrules exist, follow them; if .github/copilot-instructions.md exists, follow its guidance.

Agent behavior:
- Read 2000 lines when opening files for context; run tests after changes.
- Make small, reversible commits; run pre-commit hooks locally.

Contact: maintainers via repo issues for unclear conventions.
