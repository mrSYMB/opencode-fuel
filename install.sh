#!/usr/bin/env bash
set -euo pipefail

UNINSTALL=0
CLEAN_LEGACY=0
TARGET="auto"
CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
if [[ "$(uname -s)" == "Darwin" ]]; then
  RUNE_DIR="$HOME/Library/Application Support/rune-opencode"
else
  RUNE_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/rune-opencode"
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --uninstall) UNINSTALL=1; shift ;;
    --clean-legacy) CLEAN_LEGACY=1; shift ;;
    --target) TARGET="$2"; shift 2 ;;
    --config-dir) CONFIG_DIR="$2"; shift 2 ;;
    --rune-dir) RUNE_DIR="$2"; shift 2 ;;
    -h|--help)
      echo "Usage: ./install.sh [--uninstall] [--clean-legacy] [--target auto|desktop|rune|all] [--config-dir <path>] [--rune-dir <path>]"
      exit 0
      ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$CONFIG_DIR/opencode.jsonc"
PLUGIN_DIR="$CONFIG_DIR/plugins/opencode-fuel"
TARGET_FILE="$PLUGIN_DIR/gui-experimental.cjs"
RUNE_PLUGIN_DIR="$RUNE_DIR/plugins/opencode-fuel"
STAMP="$(date +%Y%m%d-%H%M%S)"
ENTRY="./plugins/opencode-fuel"

DO_DESKTOP=0
DO_RUNE=0
if [[ "$TARGET" == "desktop" || "$TARGET" == "all" || ( "$TARGET" == "auto" && -f "$CONFIG_FILE" ) ]]; then
  DO_DESKTOP=1
fi
if [[ "$TARGET" == "rune" || "$TARGET" == "all" || ( "$TARGET" == "auto" && -d "$RUNE_DIR" ) ]]; then
  DO_RUNE=1
fi

echo ""
echo "opencode-fuel installer (target: $TARGET)"
echo "  Desktop (Electron): $DO_DESKTOP ($CONFIG_DIR)"
echo "  OpenCode (Rune):    $DO_RUNE ($RUNE_DIR)"
echo ""

if [[ "$DO_DESKTOP" -eq 0 && "$DO_RUNE" -eq 0 ]]; then
  echo "Error: Neither OpenCode Desktop ($CONFIG_FILE) nor OpenCode Rune ($RUNE_DIR) was found." >&2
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
  if [[ "$DO_DESKTOP" -eq 1 && -f "$CONFIG_FILE" ]]; then
    cp "$CONFIG_FILE" "$CONFIG_FILE.bak-$STAMP"
    echo "[Desktop] backup -> $CONFIG_FILE.bak-$STAMP"
    update_config_jsonc "uninstall"
    rm -rf "$PLUGIN_DIR"
    echo "[Desktop] uninstalled opencode-fuel (opencode-fuel.json preserved)"
  fi
  if [[ "$DO_RUNE" -eq 1 && -d "$RUNE_PLUGIN_DIR" ]]; then
    rm -rf "$RUNE_PLUGIN_DIR"
    echo "[Rune]    uninstalled opencode-fuel"
  fi
  echo "Done. Restart OpenCode."
  exit 0
fi

if [[ "$DO_DESKTOP" -eq 1 ]]; then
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
  echo "[Desktop] copied -> $TARGET_FILE"

  cp "$CONFIG_FILE" "$CONFIG_FILE.bak-$STAMP"
  echo "[Desktop] backup -> $CONFIG_FILE.bak-$STAMP"
  update_config_jsonc "install"
  echo "[Desktop] registered \"$ENTRY\" in opencode.jsonc"

  if [[ "$CLEAN_LEGACY" -eq 1 && -d "$CONFIG_DIR/plugins/opencode-go-rings" ]]; then
    mkdir -p "$CONFIG_DIR/legacy-backup"
    mv "$CONFIG_DIR/plugins/opencode-go-rings" "$CONFIG_DIR/legacy-backup/opencode-go-rings-$STAMP"
    echo "[Desktop] archived legacy plugin -> $CONFIG_DIR/legacy-backup/opencode-go-rings-$STAMP"
  fi
fi

if [[ "$DO_RUNE" -eq 1 ]]; then
  RUNE_SRC="$SCRIPT_DIR/rune/opencode-fuel"
  if [[ ! -d "$RUNE_SRC" ]]; then
    RUNE_SRC="$SCRIPT_DIR/dist/rune/opencode-fuel"
  fi
  if [[ ! -d "$RUNE_SRC" ]]; then
    echo "Error: Cannot find Rune plugin folder rune/opencode-fuel or dist/rune/opencode-fuel" >&2
    exit 1
  fi

  mkdir -p "$RUNE_PLUGIN_DIR"
  cp -R "$RUNE_SRC/." "$RUNE_PLUGIN_DIR/"
  echo "[Rune]    copied -> $RUNE_PLUGIN_DIR"
  echo "[Rune]    on next launch, approve opencode-fuel in the trust prompt (or Settings -> Plugins)"
fi

echo ""
echo "Done. Restart OpenCode Desktop / Rune to load opencode-fuel."
echo ""
