"""Print credit lines for a video description, for the assets a video used.

Usage:  python3 tools/credits.py <asset-name-or-path> [...]
Example: python3 tools/credits.py bank mailbox bat

Only CC-BY models need a credit line. CC0, Kenney, OFL and this repo's own assets are skipped.
Names are matched against assets/catalog.json (file stem or full path under assets/).
Unknown names print to stderr and make the exit code 1.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CATALOG = os.path.join(os.path.dirname(HERE), "assets", "catalog.json")
CC_BY_URL = "https://creativecommons.org/licenses/by/3.0/"


def load_catalog(path=CATALOG):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def find_entry(entries, name):
    for e in entries:
        if name == e["path"] or name == e["name"]:
            return e
    return None


def needs_credit(entry):
    return entry.get("license", "").upper().startswith("CC-BY")


def credit_line(entry):
    title = entry.get("title") or entry["name"]
    author = entry.get("author") or "unknown author"
    link = entry.get("url") or ""
    license_name = entry.get("license", "CC-BY 3.0")
    where = f" ({link})" if link else ""
    return f'3D model "{title}" by {author}{where}, {license_name} ({CC_BY_URL})'


def main(argv):
    if not argv:
        print(__doc__.strip(), file=sys.stderr)
        return 2
    entries = load_catalog()
    lines, seen, status = [], set(), 0
    for name in argv:
        entry = find_entry(entries, name)
        if entry is None:
            print(f"unknown asset: {name}", file=sys.stderr)
            status = 1
            continue
        if not needs_credit(entry) or entry["path"] in seen:
            continue
        seen.add(entry["path"])
        lines.append(credit_line(entry))
    if lines:
        print("Credits:")
        print("\n".join(lines))
    return status


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
