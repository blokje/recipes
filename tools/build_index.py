"""Generate the lightweight search index from independent recipe files."""
import argparse
import json
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parents[1] / "docs" / "recipes"
INDEX = DIRECTORY / "index.json"


def entry(recipe):
    """Include only searchable metadata; the full card is fetched on demand."""
    return {
        "id": recipe["id"],
        "title": recipe["title"],
        "category": recipe["category"],
        "servings": recipe["servings"],
        "info": recipe["info"],
        "source": recipe["source"],
        "tags": recipe["tags"],
        "ingredients": recipe["ingredients"],
        "search": " ".join(step["label"] for step in recipe["steps"]),
    }


def build():
    recipes = [
        json.loads(path.read_text(encoding="utf-8"))
        for path in sorted(DIRECTORY.glob("*.json"))
        if path != INDEX
    ]
    return sorted((entry(recipe) for recipe in recipes), key=lambda row: row["id"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check the committed index without changing it")
    args = parser.parse_args()
    entries = build()
    if args.check:
        if json.loads(INDEX.read_text(encoding="utf-8")) != entries:
            raise SystemExit("Index is stale: run python3 tools/build_index.py")
    else:
        # One record per line: compact for the browser and small diffs in Git.
        lines = [json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in entries]
        INDEX.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")
    print(f"OK: {len(entries)} search index entries")


if __name__ == "__main__":
    main()
