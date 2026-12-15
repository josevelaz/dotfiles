# Multi-platform UI: Rune (web, desktop, iOS)

Use this branch only when the user wants **web, desktop, and iOS** targets.

Rune (`https://github.com/anomalyco/rune`) is a GPU-rendered Rust UI framework targeting web (WASM), desktop (macOS/Linux/Windows), and iOS from one crate. Alchemy serves the compiled WASM web build via `Cloudflare.Website.StaticSite` behind the Hono Worker.

## 1. Resolve pins and identifiers

Query live versions before writing Rust files:

```sh
git ls-remote https://github.com/anomalyco/rune refs/heads/dev
curl -sSf https://raw.githubusercontent.com/anomalyco/rune/dev/Cargo.toml | sed -n '/^\[patch\.crates-io\]/,/^\[/p'
rustc --version
wasm-bindgen --version
```

Confirm with the user if still open:
- Crate name (`<crate-name>`, kebab-case; Rust module identifier `<crate_ident>` with underscores)
- Display app name (`<AppName>`)
- Apple bundle ID (`<bundle-id>`, e.g. `com.dogbytelabs.<name>`)

## 2. Template files

Copy from `templates/ui-rune/`, replacing `<StackName>`, `<Project name>`, `<crate-name>`, `<crate_ident>`, `<AppName>`, `<bundle-id>`, `<rune-rev>`, `<wasm-bindgen-version>`, and `<rust-channel>`:

- `alchemy.run.ts` (uses `Cloudflare.Website.StaticSite` with `command: "scripts/build-web.sh"`, `outdir: "target/web"`, `main: "./src/worker.ts"`, and `assets: { runWorkerFirst: ["/api/*"] }`)
- `src/worker.ts` and `tests/app.tear.ts` (routes `/api/*` to Hono and falls through to `env.ASSETS.fetch(request)`)
- `Cargo.toml` and `rust-toolchain.toml` — match `[patch.crates-io]` exactly to the current Rune `dev` `Cargo.toml` at the same `rev`
- `app/Cargo.toml`, `app/index.html`, `app/src/main.rs`, `app/src/lib.rs`
- `scripts/build-web.sh`, `scripts/build-mac.sh`, `scripts/build-ios.sh` — run `chmod +x scripts/build-web.sh scripts/build-mac.sh scripts/build-ios.sh`

## 3. Update CI and agent guidance

1. Add a Rust check job to `.github/workflows/ci.yml` running `cargo fmt --all --check` and `cargo clippy --workspace --all-targets -- -D warnings`.
2. In `AGENTS.md`:
   - Commands: document `scripts/build-web.sh` (writes `target/web`), `scripts/build-mac.sh` (writes `target/mac/<AppName>.app`), `scripts/build-ios.sh` (adds `--sim`/`--device`, `--release`, `--install`), plus `cargo fmt --all --check` and `cargo clippy --workspace --all-targets -- -D warnings`.
   - Rules: extend the no-comments rule to Rust and shell scripts (`//`, `///`, `//!`, `/* */`, `#` except shebangs).

## 4. Check Rust workspace

Run:

```sh
cargo fmt --all --check
cargo check --workspace
```

Report any missing local toolchain target (`wasm32-unknown-unknown`, `aarch64-apple-ios`, `aarch64-apple-ios-sim`), missing `wasm-bindgen-cli`, or Xcode requirement as a next action rather than failing silently.

**Done when:** `Cargo.toml` patches match Rune's `dev` rev, build scripts are executable, `cargo fmt --all --check` passes, and `pnpm run validate` and `pnpm test` pass.
