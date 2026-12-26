# Rust builds

- **Default Rust workflow.** Use `blaze check` for type checking, `blaze test` to verify behavior, `blaze run` to run a binary, and `blaze build` when you need a local executable. Use `blaze test -p <package> --test <target>` when one integration test target covers the change.
- **Cargo fallback.** Use Cargo when Blaze is unavailable, cannot handle the project or target, or the project requires Cargo for CI, releases, or cross-compilation. If Blaze reports a failure that may be a compiler compatibility issue, verify it with the corresponding Cargo command.
- **Global dev profile.** `~/.cargo/config.toml` turns incremental compilation on, limits debug info to line tables, and drops it for dependencies. It overrides the same settings in a project's `Cargo.toml`. To change one project, use that project's `.cargo/config.toml`.
- **Full debugger sessions.** Build with `cargo build --profile debugging`, then delete `target/debugging` when finished.
- **Build slots.** When other agents may be building, run Cargo, Blaze and Blood builds and test suites as `build-slot <command>`. Four run at once on this computer and the rest wait. Test the packages you changed, and leave the full workspace gate for the final check before a push.
- **Build output.** Use the project's default `target` folder, or its shared build slots. When a check needs a separate `CARGO_TARGET_DIR`, delete that folder as soon as the check ends.
- **Automatic cleanup.** On macOS, `build-gc` runs hourly. It removes Rust and Blood build output idle for 24 hours, and clears a shared build slot over 10 GB. Preview with `build-gc --dry-run`; the log is `~/Library/Logs/dotfiles-build-gc.log`. Keep files you want outside `target/debug`, `target/release` and other compiler folders.
