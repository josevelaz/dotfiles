#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
target_mode="sim"
profile_flags=()
install=0

usage() {
    printf 'usage: %s [--device|--sim] [--release] [--install]\n' "$(basename "$0")"
}

for argument in "$@"; do
    case "$argument" in
        --device) target_mode="device" ;;
        --sim) target_mode="sim" ;;
        --release) profile_flags=(--release) ;;
        --install) install=1 ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            printf 'unknown option: %s\n' "$argument" >&2
            usage >&2
            exit 2
            ;;
    esac
done

rune_root="$(
    cd "$root"
    cargo metadata --format-version 1 | python3 -c 'import json, os, sys
for package in json.load(sys.stdin)["packages"]:
    if package["name"] == "rune":
        print(os.path.dirname(os.path.dirname(os.path.dirname(package["manifest_path"]))))
        break
else:
    raise SystemExit("rune is not in this workspace")
'
)"

export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$root/target}"
out="$root/target/ios/$target_mode"

"$rune_root/scripts/ios-app" \
    --manifest-path "$root/Cargo.toml" \
    -p <crate-name> \
    --bin <crate-name> \
    --name "<AppName>" \
    --display-name "<AppName>" \
    --bundle-id "<bundle-id>" \
    --deployment-target 18.0 \
    --target "$target_mode" \
    --out "$out" \
    --no-sign \
    ${profile_flags[@]+"${profile_flags[@]}"}

app="$out/<AppName>.app"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"

if [ "$install" -eq 1 ] && [ "$target_mode" = "sim" ]; then
    udid="$(xcrun simctl list devices available | awk -F '[()]' '/^ *iPhone/ { print $2; exit }')"
    if [ -z "$udid" ]; then
        printf 'No available iPhone simulator found.\n' >&2
        exit 2
    fi
    xcrun simctl boot "$udid" >/dev/null 2>&1 || true
    xcrun simctl bootstatus "$udid" -b
    xcrun simctl install "$udid" "$app"
    xcrun simctl launch "$udid" "<bundle-id>"
fi

printf '%s\n' "$app"
