"""Validate the static recipe catalog using only the standard library."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

directory = Path(__file__).resolve().parents[1] / "docs" / "recipes"
paths = sorted(path for path in directory.glob("*.json") if path.name != "index.json")
recipes = []
for path in paths:
    recipe = json.loads(path.read_text(encoding="utf-8"))
    assert path.stem == recipe["id"], (path, "filename must match recipe ID")
    recipes.append(recipe)
assert recipes, "Expected at least one recipe"
ids, urls = set(), set()
for recipe in recipes:
    rid = recipe["id"]
    assert re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", rid), f"Invalid ID: {rid}"
    assert rid not in ids, f"Duplicate ID: {rid}"
    ids.add(rid)
    for field in ("title", "category", "info"):
        assert isinstance(recipe[field], str) and recipe[field].strip(), (rid, field)
    assert recipe["servings"] is None or isinstance(recipe["servings"], str), rid
    assert isinstance(recipe["notes"], str), rid
    for field in ("ingredients", "tags"):
        assert isinstance(recipe[field], list) and all(isinstance(s, str) and s.strip() for s in recipe[field]), (rid, field)
    assert recipe["ingredients"], rid
    source = recipe["source"]
    assert isinstance(source["name"], str) and source["name"].strip(), rid
    if "url" in source:
        url = urlsplit(source["url"])
        assert url.scheme == "https" and url.netloc and not url.username and not url.password, (rid, "source URL")
        canonical = (url.netloc.lower(), url.path.rstrip("/"))
        assert canonical not in urls, (rid, "duplicate source URL")
        urls.add(canonical)
    assert recipe["steps"], rid
    for step in recipe["steps"]:
        assert step["type"] in ("voorbereiden", "mengen", "oven", "afmaken"), (rid, step)
        assert all(isinstance(step[k], str) and step[k].strip() for k in ("label", "text")), (rid, step)
        indices = step["ingredients"]
        assert isinstance(indices, list) and len(indices) == len(set(indices)), (rid, step)
        assert all(type(i) is int and 0 <= i < len(recipe["ingredients"]) for i in indices), (rid, step)
    card = recipe["card"]
    assert isinstance(card["setup"], list) and all(isinstance(line, str) and line.strip() for line in card["setup"]), (rid, "card setup")
    rows = card["rows"]
    assert isinstance(rows, list) and rows, (rid, "card rows")
    referenced = set()
    for row in rows:
        if isinstance(row, list):
            assert len(row) == 2 and isinstance(row[1], str) and row[1].strip(), (rid, row)
            index = row[0]
        else:
            index = row
        assert type(index) is int and 0 <= index < len(recipe["ingredients"]), (rid, row)
        referenced.add(index)
    assert referenced == set(range(len(recipe["ingredients"]))), (rid, "missing card ingredients")
    columns = card["columns"]
    assert isinstance(columns, list) and columns, (rid, "card columns")
    used = set()
    for column in columns:
        assert isinstance(column, list) and column, (rid, "empty card column")
        occupied = set()
        for action in column:
            assert isinstance(action, list) and len(action) == 3, (rid, action)
            first, last, label = action
            assert type(first) is int and type(last) is int and 0 <= first <= last < len(rows), (rid, action)
            assert isinstance(label, str) and label.strip(), (rid, action)
            group = set(range(first, last + 1))
            assert not group & occupied, (rid, "overlapping action groups", action)
            occupied.update(group)
            used.update(group)
    assert used == set(range(len(rows))), (rid, "unused card rows")
from build_index import build, INDEX
assert json.loads(INDEX.read_text(encoding="utf-8")) == build(), "Index is stale: run python3 tools/build_index.py"
print(f"OK: {len(recipes)} recipes and matching search index")
