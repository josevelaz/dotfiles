#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

cargo build -p <crate-name> --release --bin <crate-name>

bundle="$root/target/mac/<AppName>.app"
rm -rf "$bundle"
mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources"
cp "$root/target/release/<crate-name>" "$bundle/Contents/MacOS/<crate-name>"

cat > "$bundle/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleName</key>
    <string><AppName></string>
    <key>CFBundleDisplayName</key>
    <string><AppName></string>
    <key>CFBundleIdentifier</key>
    <string><bundle-id></string>
    <key>CFBundleExecutable</key>
    <string><crate-name></string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>0.1.0</string>
    <key>CFBundleVersion</key>
    <string>1</string>
    <key>LSMinimumSystemVersion</key>
    <string>13.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
</dict>
</plist>
PLIST

printf 'APPL????' > "$bundle/Contents/PkgInfo"
codesign --force --sign - --timestamp=none "$bundle"
codesign --verify --strict "$bundle"

echo "$bundle"
