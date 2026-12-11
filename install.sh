#!/usr/bin/env bash
set -euo pipefail

UNINSTALL=0
CLEAN_LEGACY=0
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --uninstall) UNINSTALL=1; shift ;;
    --clean-legacy) CLEAN_LEGACY=1; shift ;;
    --config-dir) CONFIG_DIR="$2"; shift 2 ;;
    -h|--help)
      echo "Usage: ./install.sh [--uninstall] [--clean-legacy] [--config-dir <path>]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$CONFIG_DIR/opencode.jsonc"
PLUGIN_DIR="$CONFIG_DIR/plugins/opencode-fuel"
TARGET_FILE="$PLUGIN_DIR/gui-experimental.cjs"
STAMP="$(date +%Y%m%d-%H%M%S)"
ENTRY="./plugins/opencode-fuel"

echo ""
echo "OpenCode config: $CONFIG_DIR"
echo ""

if [[ ! -d "$CONFIG_DIR" ]]; then
  echo "Error: OpenCode config folder not found: $CONFIG_DIR (start OpenCode Desktop once first)" >&2
  exit 1
fi
if [[ ! -f "$CONFIG_FILE" ]]; then
  echo "Error: Config file not found: $CONFIG_FILE" >&2
  exit 1
fi

update_config_jsonc() {
  local mode="$1"
  if ! command -v node >/dev/null 2>&1; then
    echo "Warning: 'node' not found. Please update $CONFIG_FILE manually:" >&2
    if [[ "$mode" == "install" ]]; then
      echo "  Add \"$ENTRY\" to the \"plugins\" array." >&2
    else
      echo "  Remove \"$ENTRY\" from the \"plugins\" array." >&2
    fi
    return 0
  fi

  node -e '
    const fs = require("node:fs");
    const [file, mode, entry, cleanLegacy] = process.argv.slice(1);
    const raw = fs.readFileSync(file, "utf8");
    const strip = (s) => s.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (m) => m.startsWith("\"") ? m : "").replace(/,(\s*[}\]])/g, "$1");
    let origParses = true;
    try { JSON.parse(strip(raw)); } catch { origParses = false; }

    const removeSet = new Set(
      mode === "uninstall" ? [JSON.stringify(entry)] :
      cleanLegacy === "1" ? ["\"./plugins/opencode-go-rings\"", "\"@slkiser/opencode-quota\""] : []
    );
    const add = mode === "install" ? JSON.stringify(entry) : null;

    const m = raw.match(/"plugins"\s*:\s*\[/);
    let next;
    if (m) {
      const start = m.index + m[0].length;
      const close = raw.indexOf("]", start);
      if (close < 0) throw new Error("Could not parse plugins array");
      const inner = strip(raw.slice(start, close));
      let items = (inner.match(/"(?:[^"\\]|\\.)*"/g) || []).filter((x) => !removeSet.has(x));
      if (add && !items.includes(add)) items.push(add);
      const body = items.length ? "\n" + items.map((i) => "    " + i).join(",\n") + "\n  " : "";
      next = raw.slice(0, start) + body + raw.slice(close);
    } else if (add) {
      const i = raw.indexOf("{");
      if (i < 0) throw new Error("Could not parse config");
      const rest = raw.slice(i + 1).trimStart();
      const comma = rest.startsWith("}") ? "" : ",";
      next = raw.slice(0, i + 1) + `\n  "plugins": [\n    ${add}\n  ]${comma}` + raw.slice(i + 1);
    } else {
      next = raw;
    }

    if (origParses) JSON.parse(strip(next));
    fs.writeFileSync(file, next, "utf8");
  ' "$CONFIG_FILE" "$mode" "$ENTRY" "$CLEAN_LEGACY"
}

if [[ "$UNINSTALL" -eq 1 ]]; then
  cp "$CONFIG_FILE" "$CONFIG_FILE.bak-$STAMP"
  echo "[1/2] backup -> $CONFIG_FILE.bak-$STAMP"
  update_config_jsonc "uninstall"
  rm -rf "$PLUGIN_DIR"
  echo "[2/2] uninstalled opencode-fuel (opencode-fuel.json preserved)"
  echo "Done. Restart OpenCode Desktop."
  exit 0
fi

SOURCE_BUNDLE="$SCRIPT_DIR/gui-experimental.cjs"
if [[ ! -f "$SOURCE_BUNDLE" ]]; then
  SOURCE_BUNDLE="$SCRIPT_DIR/dist/gui-experimental.cjs"
fi
if [[ ! -f "$SOURCE_BUNDLE" ]]; then
  echo "Error: Cannot find gui-experimental.cjs next to install.sh or in dist/" >&2
  exit 1
fi

mkdir -p "$PLUGIN_DIR"
cp "$SOURCE_BUNDLE" "$TARGET_FILE"
echo "[1/2] plugin copied -> $TARGET_FILE"

cp "$CONFIG_FILE" "$CONFIG_FILE.bak-$STAMP"
echo "[2/2] backup        -> $CONFIG_FILE.bak-$STAMP"
update_config_jsonc "install"
echo "      registered \"$ENTRY\" in opencode.jsonc"

if [[ "$CLEAN_LEGACY" -eq 1 && -d "$CONFIG_DIR/plugins/opencode-go-rings" ]]; then
  mkdir -p "$CONFIG_DIR/legacy-backup"
  mv "$CONFIG_DIR/plugins/opencode-go-rings" "$CONFIG_DIR/legacy-backup/opencode-go-rings-$STAMP"
  echo "      archived legacy plugin -> $CONFIG_DIR/legacy-backup/opencode-go-rings-$STAMP"
fi

echo ""
echo "Done. Fully quit and reopen OpenCode Desktop to load opencode-fuel."
echo ""
