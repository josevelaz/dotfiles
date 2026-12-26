# Anti-slop plugin

- Source: https://github.com/dmmulroy/anti-slop, copied from the `install-anti-slop` skill bundle synced into dotfiles on 2026-11-23 (skills.sh folder hash `97962dc9fad565ca7695bf57805d9d0138ce1def`). The exact upstream commit is unknown.
- No local changes to the plugin source. Every generic and Effect rule is enabled in the project's `.oxlintrc.json` except `require-safety-comment-for-type-assertion`, which conflicts with the no-comments rule, with `no-runtime-typeof` set to `allowInTypeGuards: true`.
- `vendor/eslint-stylistic/` keeps its own `LICENSE` and `UPSTREAM.md`.
- Imports only `@oxlint/plugins`; install it at exactly the installed `oxlint` version.
