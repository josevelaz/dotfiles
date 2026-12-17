# Rust builds

- **Check or test.** Use `cargo check --tests` when type checking is enough. When you need to verify behavior, run the relevant tests. Use `cargo test -p <package> --test <target>` when a single integration test target covers the change.
- **Keep incremental compilation on** for local development.
- **Cap debug artifacts by size** when setting up retention. Cargo's automatic cache cleanup covers downloaded dependencies; it does not cap an active project's build artifacts. When the debug cache exceeds its cap and no build is running, preview with `cargo clean --profile dev --dry-run`. For authorized cleanup, run `cargo clean --profile dev`. The next debug build will recompile the cleared artifacts.
