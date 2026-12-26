#!/usr/bin/env bash
# Installs the skill for your coding agent by symlinking it into the usual skill folders.
# The repository stays where you cloned it; if you move it, run this again.
set -euo pipefail

NAME="roblox-claude-skill"
REPO="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="$REPO/skills/$NAME"

if [ ! -f "$SRC/SKILL.md" ]; then
  echo "error: $SRC/SKILL.md not found. Run this from a full clone of the repository." >&2
  exit 1
fi

failed=0
for dir in "$HOME/.claude/skills" "$HOME/.agents/skills"; do
  dest="$dir/$NAME"
  if [ -e "$dest" ] && [ ! -L "$dest" ]; then
    echo "skipped: $dest already exists and is not a link. Move it away, then run this again." >&2
    failed=1
    continue
  fi
  mkdir -p "$dir"
  ln -sfn "$SRC" "$dest"
  echo "installed: $dest -> $SRC"
done
exit "$failed"
