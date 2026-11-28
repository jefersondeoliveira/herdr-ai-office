#!/usr/bin/env bash
# Installs or updates the herdr-ai-office mod in the Herdr app of this computer.
#
#   ./install.sh            copies the mod of this repository into Herdr's mods folder
#   ./install.sh --update   first pulls the latest version (git pull)
#   ./install.sh --remove   takes the mod out of Herdr
#
# Run it on the computer where the Herdr window opens. No need to restart Herdr.
set -euo pipefail

NAME="herdr-ai-office"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$REPO/mods/$NAME"
# Herdr's own rule: HERDR_APP_HOME, else XDG_CONFIG_HOME/herdr-app, else ~/.config/herdr-app.
APP_HOME="${HERDR_APP_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app}"
DEST="$APP_HOME/mods/$NAME"

case "${1:-}" in
  "") ;;
  --update)
    echo "Pulling the latest version..."
    git -C "$REPO" pull --ff-only
    ;;
  --remove)
    if [ -d "$DEST" ]; then rm -r "$DEST"; echo "Removed: $DEST"; else echo "The mod is not installed in $DEST"; fi
    exit 0
    ;;
  -h|--help) sed -n '2,8p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "Unknown option: $1 (use --update, --remove or --help)" >&2; exit 2 ;;
esac

if [ ! -f "$SRC/main.js" ]; then echo "The mod was not found in $SRC" >&2; exit 1; fi
if [ ! -d "$APP_HOME" ]; then
  echo "The Herdr app folder was not found at $APP_HOME." >&2
  echo "Open Herdr once on this computer, or point HERDR_APP_HOME at its folder." >&2
  exit 1
fi

# Copies to a folder beside it and swaps at once: Herdr never reads half a mod, and a file that left the
# repository is not left behind in the installation.
mkdir -p "$APP_HOME/mods"
TMP="$APP_HOME/mods/.$NAME.tmp.$$"
trap 'rm -rf "$TMP"' EXIT
cp -R "$SRC" "$TMP"
if [ -d "$DEST" ]; then rm -r "$DEST"; WHAT="Updated"; else WHAT="Installed"; fi
mv "$TMP" "$DEST"
echo "$WHAT: $DEST"

if command -v herdr-app >/dev/null 2>&1; then
  if herdr-app check "$DEST"; then echo "Herdr loaded the mod with no error."; else echo "'herdr-app check' reported an error (above)." >&2; exit 1; fi
else
  echo "The 'herdr-app' command was not found to check the mod; it should show up in Herdr anyway."
fi
echo "To open it: command palette (Cmd+Shift+P on macOS) > \"Office\"."
