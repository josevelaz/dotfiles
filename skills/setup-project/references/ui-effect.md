# Web-only UI: Effect UI + StyleX

Use this branch only when the user wants a **web-only UI**.

Effect UI ships inside `effect` (`effect/ui`, `effect/ui/html`, `effect/ui/kit`) — do not install a separate `@effect/ui` package. Pair it with StyleX (`@stylexjs/stylex` and `@stylexjs/unplugin`) built through Vite and deployed via `Cloudflare.Website.EffectUI`.

## 1. Install dependencies

Query current versions at run time:

```sh
npm view @alchemy.run/frontend-frameworks version
npm view @stylexjs/stylex version
npm view @stylexjs/unplugin version
npm view vite version
```

1. Install `@stylexjs/stylex` as a dependency.
2. Install `@alchemy.run/frontend-frameworks` (same version as `alchemy`), `@stylexjs/unplugin` (same version as `@stylexjs/stylex`), and `vite` as dev dependencies.
3. Add `esbuild: true` under `allowBuilds` in `pnpm-workspace.yaml` alongside `workerd: true`.

## 2. Template files

Copy from `templates/ui-effect/`, replacing `<StackName>` and `<Project name>` (merging when files already exist):

- `alchemy.run.ts` (uses `Cloudflare.Website.EffectUI` with `main: "./src/worker.ts"` and `assets: { runWorkerFirst: ["/api/*"] }`)
- `vite.config.ts` (wires `@stylexjs/unplugin/vite` with `useCSSLayers: true`)
- `index.html`
- `src/app.css` (reset layer only)
- `src/styles/tokens.stylex.ts` and `src/styles/sx.ts`
- `src/ui/App.ts` and `src/ui/entry.client.ts`
- `src/worker.ts` (routes `/api/*` to Hono and falls through to `env.ASSETS.fetch(request)`)
- `tests/app.tear.ts` (stubs `ASSETS` for Tear tests)

## 3. Update config, scripts and guidance

1. Update `tsconfig.json`:
   - Set `compilerOptions.lib` to `["ES2022", "DOM", "DOM.Iterable"]`.
   - Add `"vite/client"` to `compilerOptions.types`.
   - Add `"vite.config.ts"` to `include`.
2. Add `"build": "vite build"` to `package.json` scripts and include `&& pnpm run build` in `validate` (or run it in CI after `validate`).
3. In `AGENTS.md`:
   - Commands: note `pnpm run build` compiles the Effect UI + StyleX client bundle with Vite.
   - Rules: state that UI uses `effect/ui` and StyleX in `.ts` files (no JSX), with tokens in `src/styles/tokens.stylex.ts` and `src/app.css` as the only stylesheet (reset layer only).

**Done when:** `pnpm run build` compiles the Effect UI + StyleX bundle cleanly, and `pnpm run validate` and `pnpm test` pass.
