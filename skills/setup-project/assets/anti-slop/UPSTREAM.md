# Anti-slop plugin

- Source: https://github.com/dmmulroy/anti-slop, first vendored into Herder in commit `ea3cf32` (2026-10-31).
- This copy matches Herder's `tools/oxlint/anti-slop/` as of Herder commit `88754d6` (2026-12-02).
- Deliberate deviations from upstream: Herder removed `no-array-filter-map`, `no-reduce-accumulator-copy`, `require-readable-spacing` and every Effect rule except `no-service-constructor-imports`, along with their shared helpers and the vendored ESLint Stylistic code.
- Imports only `@oxlint/plugins`; install it at exactly the installed `oxlint` version.
