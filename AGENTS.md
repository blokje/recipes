# Receptenboek: agent instructions

## Start here
- Repository: `blokje/recipes`, branch `main`. Public static GitHub Pages site: `https://blokje.github.io/recipes/`, source `main:/docs`.
- Read this file plus only the files needed for the current request. For a recipe import, inspect the compact `docs/recipes/index.json` for duplicates; read only an individual recipe file when modifying it. Do not read or rewrite the frontend. Never duplicate the complete project into a response.
- Work in Dutch for all user-facing content. Keep solutions small and readable. No em-dashes.
- No database, backend, dependencies, framework, generated bundle or package manager unless explicitly requested.
- Preserve existing recipes, stable IDs, links, local favorites and ingredient checkboxes. Keep existing changes by others. Commit only relevant changes; never force push.

## File map
- `docs/recipes/<id>.json`: source of truth; one JSON object per recipe, filename matches stable ID.
- `docs/recipes/index.json`: generated lightweight search index, one entry per line; never store complete recipe text or card data here.
- `tools/build_index.py`: dependency-free index generator. Run after recipe changes.
- `docs/index.html`: page shell and controls.
- `docs/style.css`: responsive layout and recipe-card colors, dark mode and print.
- `docs/art.js`: hand-drawn SVG illustration and tile color per recipe, chosen by keywords in the title (earliest match wins, frying pan as fallback). Static code only, never recipe text. See Illustration style.
- `docs/app.js`: filtering, routing, rendering and localStorage.
- `docs/shopping.js`: shopping list (`#/boodschappen`): selection, servings per dish, merged checklist. Loaded before `app.js` and uses its helpers at call time. Ingredients merge only when name and unit match exactly; counted items are rounded up to whole pieces. Items are grouped by store aisle through keywords in `AISLE_WORDS` (first matching rule wins, otherwise Overig); extend that list when an imported ingredient lands in the wrong aisle.
- Local storage: multiple tabs share it. Reload before every change (`loadShopping`, `loadWeek`, `setStored`) and never write back an older in-memory copy. `read()` returns the fallback when the stored shape differs; `syncStorage` in `app.js` refreshes other tabs.
- `docs/weekmenu.js`: week menu (`#/weekmenu`): dishes per day, recipe picker, filling empty days, sending dishes to the shopping list. Loaded before `app.js`; uses its helpers at call time only.
- `docs/offers.js`: matches supermarket offers to recipe ingredients through `OFFER_PRODUCTS` (one pattern for both ingredient and offer); `PROCESSED` rejects other products such as tomatensoep. `SECTION` skips department headings from a copied store page. Extend `OFFER_PRODUCTS` when an imported recipe has a main ingredient that is not listed. The shopping list shows offers valid today per item through `ingredientOffers`. Offers are pasted by the user and stay in localStorage. Do not add automatic fetching: ah.nl, jumbo.com and lidl.nl refuse or bot-check automated requests (checked 30 December 2026).
- `tools/validate.py`: dependency-free catalog validation.
- `README.md`: use and local preview.

## URL-only import (default when Rick sends a recipe link)
1. Open the source itself. Verify the ingredients, quantities, servings, prep and cook times, oven temperatures and full preparation. Prefer the actual recipe over snippets. If blocked, ask for the recipe text; do not guess.
2. Check the current `docs/recipes/index.json` for duplicates by source URL (ignore tracking query/fragment) and title/ID. Prefer programmatic filtering so the whole index does not take up model context. Do not silently overwrite an existing recipe.
3. Create `docs/recipes/<id>.json` with a single recipe object, preserving source name and URL. Record factual ingredient quantities and rewrite cooking directions as short, practical instructions in your own words. Do not republish a third-party introduction, description, photo or instructions verbatim. Keep user-supplied recipes intact. If a fact is missing, omit it or mark it unknown, not as zero.
4. Split preparation by meaningful actions. Every distinct oven phase has a separate step, with source temperature and duration if known. Ingredient indices in each step must refer to the zero-based ingredient array and include every ingredient actually used. Do not assign arbitrary ingredients to preheating or other equipment-only steps; use an empty array.
5. Design the recipe flow card using the card schema below. Keep quantities and units in the ingredient strings; preserve optional ingredients, approximate values and notes. Use tags Oven/Pan when applicable, plus useful factual tags if known. Use broad Dutch categories such as Hoofdgerecht, Bijgerecht, Gebak, Lunch or Dessert. Keep servings as a string including unit or null. Use unknowns transparently.
6. Run `python3 tools/build_index.py` and `python3 tools/validate.py`. Review the changed object and source against each other. Commit only the new recipe file and regenerated index together in one commit for a normal import, on main if the user requested direct import. For a connector-only edit, add or replace the corresponding index entry in ID order using the exact `entry()` mapping in `tools/build_index.py`; verify the resulting entry and duplicate checks. No frontend or unrelated recipe edits. Use a short commit message such as `Add recipe: [title]`. Report the new direct recipe URL (`https://blokje.github.io/recipes/#<id>`) and commit; state any missing source details or deployment uncertainty.

### Recipe shape
```json
{
  "id": "unieke-stabiele-slug",
  "title": "Receptnaam",
  "category": "Hoofdgerecht",
  "servings": "4 personen",
  "info": "Bereiden in een pan.",
  "source": {"name": "Bronnaam", "url": "https://example.org/recept"},
  "ingredients": ["2 uien", "1 el olie"],
  "steps": [
    {"type": "voorbereiden", "label": "Snijden", "text": "Snipper de uien.", "ingredients": [0]},
    {"type": "mengen", "label": "Bakken", "text": "Fruit de ui in de olie.", "ingredients": [0, 1]}
  ],
  "card": {
    "setup": [],
    "rows": [0, 1],
    "columns": [[[0, 0, "snipper"]], [[0, 1, "fruit"]]]
  },
  "notes": "",
  "tags": ["Pan"]
}
```
Only source.url is optional; use source.name even for recipes without a source URL. Allowed step types: voorbereiden, mengen, oven, afmaken. Labels are short and distinguish steps; detailed text contains the instructions. ID: lowercase Latin letters, digits and hyphens, unique. Never change existing IDs merely to improve spelling.

## Card design (original diagram, not a process matrix)
The original user reference is a simple printed table: white paper, black Arial-like text, thin green rules, slightly heavier green outer frame. No colored action backgrounds, icons, step headings, or title/metadata rows inside the card. Only useful equipment and oven instructions go into full-width rows at the top. Ingredient rows on the left are broad and compact; narrow action columns to the right use centered short verbs, times and temperatures on separate lines. Empty areas merge horizontally and vertically. The original shows progressively bigger ingredient groups coming together, not a set of repeated markers for each ingredient.

- The required `card` object models the actual cooking flow separately from detailed `steps`. Do not automatically convert each step's ingredient list into repeated cells. Design a compact flow that makes culinary sense.
- `setup`: list of short full-width preparation instructions, e.g. preheat and prepare a pan; empty list is fine for no setup.
- `rows`: ingredient indices (zero-based in ingredients), arranged for the cooking sequence. Use `[index, "specific portion text"]` only if a source quantity is divided or a note is needed, e.g. each of two documented 1 el portions of 2 el oil. All original ingredients must appear. Never invent portions.
- `columns`: array of action columns from left to right. Each consists of one or more `[firstRow, lastRow, "short label"]` triples. Indices are zero-based **card row** positions, inclusive, not original ingredient indices. Groups in a column must not overlap. Multiple separate actions may be aligned in a column when they are independent. If a mixture receives another ingredient, use one continuous block spanning the old mixture and the new ingredient; don't repeat the label.
- Use concise action labels with newline escapes for useful line breaks, e.g. `"bak\n200 °C\n25 min"`. Use the source's actual times and temperatures. Keep exact steps under the expandable full preparation section and in cooking mode.
- Preserve the compact green-and-white card even in dark mode (the outer app still follows the chosen theme). Scroll horizontally inside the card on phones. Print the compact card by default; cooking mode retains the checklist and full instructions.
- `docs/app.js` rescales amounts per recipe at display time. Write `servings` as `"4 personen"`, `"3 tot 4 personen"` or `"12 stukken"`; with `null` the site offers a multiplier instead. Start ingredients with the amount, and write amounts in steps and card labels with a unit (`1 el`, `200 ml`). For counted ingredients whose noun is not in `PLURALS`, add the singular/plural pair there; that is the only frontend edit allowed during an import (and bump the version query).
- When changing CSS or JS, increment its version query in index.html to prevent an older cached deployment.

## Illustration style (`docs/art.js`)
Flat, cheerful paper-cut style: one recognizable main ingredient or dish in a few large shapes on a soft, solid tile color. The drawing represents a type of dish, not the exact recipe; reuse an existing drawing whenever it fits.

- **Entry**: `key: [tile color, title keywords, SVG content]`. Draw on a 100 x 100 area without an `<svg>` wrapper; `recipeArt()` adds it, along with `aria-hidden`.
- **Shapes**: simple `path`, `circle`, `ellipse` and `rect` elements with rounded, slightly irregular forms. Fill the area generously, with a small margin. Keep it to one subject, at most with a small companion (nachos with avocado).
- **Color**: solid fills, warm and saturated, clearly contrasting with the tile. Suggest depth with a lighter or darker shade of the same color, not with gradients, shadows, filters or opacity. Use the `LEAF` constant for leaves and herbs.
- **Lines**: no black outlines. Use strokes only for details (stem, highlight, veins, pasta edge; about 3 to 5 wide) or thick parts such as a bone or pan handle (about 10), preferably with round caps.
- **Detail**: a few dots or lines are enough. It must remain recognizable at 62 px (shopping list) and look good at 200 px (featured tile). No text, faces, plates, table settings, scenes or background shapes.
- **Tile colors**: choose from the existing pastels: blue `#bfe0f5`, orange `#f7b48f`, pink `#ffc7d3`, peach `#f6c9b4`, yellow `#ffd35c`, green `#cfe39a`, lilac `#d7cbf2`. Tiles keep these colors and dark text in dark mode, so always use a light color.
- **Keywords**: lowercase regex matched against the lowercased title. The match earliest in the title wins; on a tie, the earlier entry in `ART` wins. Use `\b` or a lookahead to prevent false matches (`\bvis`, `stoof(?!pe)`). `pan` has no keywords and is the fallback.
- **Safety**: only original, static SVG code. No external images, icon sets, emoji, scripts or recipe text.
- **Changing**: not part of a normal recipe import; use a separate commit. Bump the `art.js` version query in `docs/index.html`, run `node --check docs/art.js`, and view the drawing on a tile, the recipe page and the shopping list, including on mobile.

## Changes and checks
- `python3 tools/build_index.py` to refresh the derived index after a recipe change, then `python3 tools/validate.py` to validate all recipe files and index consistency.
- `python3 tools/build_index.py --check` to verify index consistency without writing.
- `node --check` on every changed file in `docs/*.js` for JS changes.
- Preview: `python3 -m http.server 8000 --directory docs`; open localhost:8000. For UI changes smoke-test search, category/method filters, empty state, recipe links, back navigation, favorites, cooking checklist, the import dialog and narrow mobile width. Test dark mode and print when changing styles.
- Never claim a browser or Pages check passed if not performed.
- Render source strings with textContent, not innerHTML; only allow validated external HTTP(S) sources. No credentials in the site or repository. Favorites/checklists/shopping list/week menu/offers stay local, not in Git.
- GitHub Pages serves docs directly; the search index is committed alongside recipe changes and no site build is required. The browser fetches only the search index and opened recipes; the shopping list uses the ingredients in the index. Use no-cache revalidation for JSON requests to avoid mixing data from successive deployments. Do not change Pages settings unnecessarily.
