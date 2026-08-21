#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later

set -euo pipefail

readonly PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"

node --check "$PROJECT_DIR/extension.js"
node --check "$PROJECT_DIR/prefs.js"
for source_file in "$PROJECT_DIR"/prefs/*.js "$PROJECT_DIR"/shell/*.js; do
    node --check "$source_file"
done
glib-compile-schemas --strict --dry-run "$PROJECT_DIR/schemas"

rg -q 'connectObject\(' "$PROJECT_DIR/shell/starfield.js"
rg -q 'disconnectObject\(' "$PROJECT_DIR/shell/starfield.js"
if rg -n 'connectObject\(|disconnectObject\(' \
    "$PROJECT_DIR/prefs.js" "$PROJECT_DIR/prefs"; then
    printf 'Shell-only signal helpers used in the preferences process.\n' >&2
    exit 1
fi
rg -q 'GLib.Source.remove' "$PROJECT_DIR/shell/starfield.js"
if rg -n 'console\.log|console\.debug' \
    "$PROJECT_DIR/extension.js" "$PROJECT_DIR/shell"; then
    printf 'Unexpected routine logging in the shell process.\n' >&2
    exit 1
fi
