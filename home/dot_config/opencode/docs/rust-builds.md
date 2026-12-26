# Rust builds

- **Default Rust workflow.** Use `blaze check` for type checking, `blaze test` to verify behavior, `blaze run` to run a binary, and `blaze build` when you need a local executable. Use `blaze test -p <package> --test <target>` when one integration test target covers the change.
- **Cargo fallback.** Use Cargo when Blaze is unavailable, cannot handle the project or target, or the project requires Cargo for CI, releases, or cross-compilation. If Blaze reports a failure that may be a compiler compatibility issue, verify it with the corresponding Cargo command.
- **Global dev profile.** `~/.cargo/config.toml` turns incremental compilation on, limits debug info to line tables, and drops it for dependencies. It overrides the same settings in a project's `Cargo.toml`, so change them there, or in a project's `.cargo/config.toml` for one project.
- **Full debugger sessions.** Build with `cargo build --profile debugging`, then delete `target/debugging` when finished.
- **Cap debug artifacts by size** when setting up retention. Cargo's automatic cache cleanup covers downloaded dependencies; it does not cap an active project's build artifacts. When the debug cache exceeds its cap and no build is running, preview with `cargo clean --profile dev --dry-run`. For authorized cleanup, run `cargo clean --profile dev`. The next debug build will recompile the cleared artifacts.
