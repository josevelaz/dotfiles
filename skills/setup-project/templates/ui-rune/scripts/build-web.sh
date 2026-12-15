#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(awk '/^name = "wasm-bindgen"$/ {getline; gsub(/"/,"",$3); print $3}' Cargo.lock)
if [[ $(wasm-bindgen --version) != "wasm-bindgen $version" ]]; then
    echo "Expected wasm-bindgen $version" >&2
    exit 1
fi
export CARGO_TARGET_DIR="$PWD/target"
cargo build --locked --release --target wasm32-unknown-unknown --lib -p <crate-name>
out=$(mktemp -d target/web.XXXXXX)
trap 'rm -rf "$out"' EXIT
wasm-bindgen --target web --out-dir "$out" --out-name app --no-typescript --remove-name-section target/wasm32-unknown-unknown/release/<crate_ident>.wasm
cp app/index.html "$out/"
rm -rf target/web
mv "$out" target/web
du -h target/web/app_bg.wasm
