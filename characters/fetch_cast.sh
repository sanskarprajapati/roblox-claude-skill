#!/usr/bin/env bash
# Downloads the 33 base characters used in our videos into assets/avatars/fetched/ (gitignored).
# They contain Roblox catalogue items owned by Roblox and their creators, so they are not part of this repo.
# Usage: bash characters/fetch_cast.sh --accept-terms
set -euo pipefail
REPO="https://github.com/CocajolaOffical/town-story-engine"
COMMIT="709befbdfc002d8065014fffa1e86fe174f5b930"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/assets/avatars/fetched"
if [ "${1:-}" != "--accept-terms" ]; then
  echo "These characters use Roblox items and stay under Roblox's terms, not this repo's licence."
  echo "To download them, run: bash characters/fetch_cast.sh --accept-terms"
  exit 1
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
git clone -q --filter=blob:none --no-checkout "$REPO" "$TMP/src"
git -C "$TMP/src" sparse-checkout set assets/avatars_classic
git -C "$TMP/src" checkout -q "$COMMIT"
mkdir -p "$OUT"
cp -R "$TMP/src/assets/avatars_classic/." "$OUT/"
echo "Done: $(find "$OUT" -name avatar.json | wc -l | tr -d ' ') characters in assets/avatars/fetched/"
