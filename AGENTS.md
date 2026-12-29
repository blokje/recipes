# Receptenboek: agent instructions

## Start here
- Repository: `blokje/recipes`, branch `main`. Public static GitHub Pages site: `https://blokje.github.io/recipes/`, source `main:/docs`.
- Read this file plus only the files needed for the current request. For a recipe import, read `docs/recipes.json`; do not read or rewrite the frontend. Never duplicate the complete project into a response.
- Work in Dutch for all user-facing content. Keep solutions small and readable. No em-dashes.
- No database, backend, dependencies, framework, generated bundle or package manager unless explicitly requested.
- Preserve existing recipes, stable IDs, links, local favorites and ingredient checkboxes. Keep existing changes by others. Commit only relevant changes; never force push.

## File map
- `docs/recipes.json`: sole source of truth; plain JSON array, one object per recipe.
- `docs/index.html`: page shell and controls.
- `docs/style.css`: responsive layout and recipe-card colors, dark mode and print.
- `docs/app.js`: filtering, routing, rendering and localStorage.
- `tools/validate.py`: dependency-free catalog validation.
- `README.md`: use and local preview.

## URL-only import (default when Rick sends a recipe link)
1. Open the source itself. Verify the ingredients, quantities, servings, prep and cook times, oven temperatures and full preparation. Prefer the actual recipe over snippets. If blocked, ask for the recipe text; do not guess.
2. Read current `docs/recipes.json`. Check for duplicates by source URL (ignore tracking query/fragment) and title/ID. Do not silently overwrite an existing recipe.
3. Add a new recipe object, preserving source name and URL. Record factual ingredient quantities and rewrite cooking directions as short, practical instructions in your own words. Do not republish a third-party introduction, description, photo or instructions verbatim. Keep user-supplied recipes intact. If a fact is missing, omit it or mark it unknown, not as zero.
4. Split preparation by meaningful actions. Every distinct oven phase has a separate step, with source temperature and duration if known. Ingredient indices in each step must refer to the zero-based ingredient array and include every ingredient actually used. Do not assign arbitrary ingredients to preheating or other equipment-only steps; use an empty array.
5. Keep quantities and units in the ingredient strings; preserve optional ingredients, approximate values and notes. Use tags Oven/Pan when applicable, plus useful factual tags if known. Use broad Dutch categories such as Hoofdgerecht, Bijgerecht, Gebak, Lunch or Dessert. Keep servings as a string including unit or null. Use unknowns transparently.
6. Validate the JSON (see below). Review the changed object and source against each other. Commit only the catalog for a normal import, on main if the user requested direct import. Use a short commit message such as `Add recipe: [title]`. Report the new direct recipe URL (`https://blokje.github.io/recipes/#<id>`) and commit; state any missing source details or deployment uncertainty.

### Recipe shape
```json
{
  "id": "unieke-stabiele-slug",
  "title": "Receptnaam",
  "category": "Hoofdgerecht",
  "servings": "4 personen",
  "info": "Oven: 200 °C. Bereiden: 15 min.",
  "source": {"name": "Bronnaam", "url": "https://example.org/recept"},
  "ingredients": ["2 uien", "1 el olie"],
  "steps": [
    {"type": "voorbereiden", "label": "Snijden", "text": "Snipper de uien.", "ingredients": [0]},
    {"type": "mengen", "label": "Bakken", "text": "Fruit de ui in de olie.", "ingredients": [0, 1]}
  ],
  "notes": "",
  "tags": ["Pan"]
}
```
Only source.url is optional; use source.name even for recipes without a source URL. Allowed step types: voorbereiden, mengen, oven, afmaken. Labels are short and distinguish steps; detailed text contains the instructions. ID: lowercase Latin letters, digits and hyphens, unique. Never change existing IDs merely to improve spelling.

## Card design
Follow the original visual inspiration: a fine green table grid with ingredients in a broad left column and compact action cells progressing left to right. Full-width rows at the top contain title, oven/preparation and equipment instructions. Do not add a separate action header row. Use short action labels, not full instruction paragraphs, inside the grid. Adjacent rows sharing an action use rowspan; empty rectangles use rowspan and colspan. Oven cells display temperature and duration separately when known. Subtle blue preparing, orange mixing/pan, red oven and purple finishing are allowed, but green grid and legibility dominate. Keep the table scrollable inside the card on phones. Detailed steps below the grid and separate cooking mode remain available. Never invent temperatures/times. When changing CSS or JS, increment its version query in index.html to prevent the browser retaining an older deployment.

## Changes and checks
- `python3 tools/validate.py` for every recipe/data change.
- `node --check docs/app.js` for JS changes.
- Preview: `python3 -m http.server 8000 --directory docs`; open localhost:8000. For UI changes smoke-test search, category/method filters, empty state, recipe links, back navigation, favorites, cooking checklist, the import dialog and narrow mobile width. Test dark mode and print when changing styles.
- Never claim a browser or Pages check passed if not performed.
- Render source strings with textContent, not innerHTML; only allow validated external HTTP(S) sources. No credentials in the site or repository. Favorites/checklists stay local, not in Git.
- GitHub Pages serves docs directly; no build or manual sync. Do not change Pages settings unnecessarily.
