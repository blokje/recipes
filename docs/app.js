"use strict";
const $ = id => document.getElementById(id);
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const normalize = text => String(text ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
let recipes = [], favorites = new Set(read("recipes-favorites", [])), onlyFavorites = false;
let view = "card", routeVersion = 0, visibleLimit = 24;
const recipeCache = new Map();
let libraryScroll = 0;
const recipeMeta = (recipe, short) => [recipe.servings, (short ? recipe.info.replace(/^\(.*?\)\s*/, "") : recipe.info).split("Bron:")[0].trim().replace(/\.$/, "")].filter(Boolean).join(" · ");
function toggleFavorite(id) {
  favorites.has(id) ? favorites.delete(id) : favorites.add(id);
  save("recipes-favorites", [...favorites]);
}
function heart(recipe) {
  const selected = favorites.has(recipe.id);
  const button = el("button", "heart");
  button.type = "button";
  button.setAttribute("aria-label", selected ? "Verwijder uit favorieten" : "Bewaar als favoriet");
  button.setAttribute("aria-pressed", String(selected));
  button.onclick = () => {
    toggleFavorite(recipe.id);
    button.setAttribute("aria-pressed", String(favorites.has(recipe.id)));
    button.setAttribute("aria-label", favorites.has(recipe.id) ? "Verwijder uit favorieten" : "Bewaar als favoriet");
    if (onlyFavorites && !$("library").hidden) renderLibrary();
  };
  return button;
}
function renderLibrary() {
  const terms = normalize($("query").value).trim().split(/\s+/).filter(Boolean);
  const matches = recipes.filter(r => {
    const searchable = r.searchText;
    return terms.every(t => searchable.includes(t)) &&
      (!$("category").value || r.category === $("category").value) &&
      (!$("method").value || r.tags.includes($("method").value)) &&
      (!onlyFavorites || favorites.has(r.id));
  });
  $("count").textContent = matches.length;
  $("results").replaceChildren();
  if (!matches.length) $("results").append(el("p","empty","Geen recepten gevonden. Probeer een andere zoekterm."));
  let category;
  for (const recipe of matches.slice(0, visibleLimit)) {
    if (recipe.category !== category) $("results").append(el("h2", "group", category = recipe.category));
    const card = el("article","recipe"), main = el("div","recipe-main");
    const h = el("h3"), link = el("a",null,recipe.title);
    link.href = "#" + recipe.id;
    h.append(link);
    main.append(h,el("p","meta",recipeMeta(recipe,true)));
    card.append(main,heart(recipe));
    $("results").append(card);
  }
  if (matches.length > visibleLimit) {
    const more = el("button", "load-more", "Meer recepten tonen (" + (matches.length - visibleLimit) + ")");
    more.onclick = () => { visibleLimit += 24; renderLibrary(); };
    $("results").append(more);
  }
}
function grid(recipe) {
  const card = recipe.card;
  if (!card) return cooking(recipe);
  const wrap = el("div", "recipe-grid"), table = el("table", "recipe-matrix");
  wrap.tabIndex = 0;
  wrap.setAttribute("aria-label", "Bereidingsschema, horizontaal scrollbaar");
  table.setAttribute("aria-label", recipe.title);
  const rows = card.rows.map(row => Array.isArray(row) ? row[1] : recipe.ingredients[row]);
  const columns = card.columns;
  // Wider only where the actual action label needs it, keeping short columns narrow.
  const widths = columns.map(column => Math.max(70, Math.min(115,
    Math.max(...column.map(action => Math.max(...action[2].split(/\s+/).map(word => word.length)))) * 8 + 14)));
  // CSS bepaalt de ingrediëntenkolom (--first), zodat draaien van de telefoon direct werkt.
  wrap.style.setProperty("--actions", widths.reduce((sum, w) => sum + w, 0) + "px");
  const colgroup = el("colgroup");
  colgroup.append(el("col", "first"));
  widths.forEach(w => { const col = el("col"); col.style.width = w + "px"; colgroup.append(col); });
  table.append(colgroup);
  if (card.setup.length) {
    const head = el("thead");
    for (const instruction of card.setup) {
      const row = el("tr"), cell = el("td", "matrix-intro"); cell.append(el("span", null, instruction));
      cell.colSpan = columns.length + 1; row.append(cell); head.append(row);
    }
    table.append(head);
  }

  // Every entry represents one contiguous ingredient group, not repeated tags.
  // Empty cells form rectangles; the resulting structure mirrors a cooking flow.
  const actions = rows.map(() => Array(columns.length).fill(null));
  columns.forEach((column, j) => column.forEach(([first, last, label]) => {
    const action = { first, last, label };
    for (let i = first; i <= last; i++) actions[i][j] = action;
  }));
  const occupied = rows.map(() => Array(columns.length).fill(false));
  const mark = (i, j, height, span) => {
    for (let r = i; r < i + height; r++) for (let c = j; c < j + span; c++) occupied[r][c] = true;
  };
  const body = el("tbody");
  for (let i = 0; i < rows.length; i++) {
    const tr = el("tr"), ingredient = el("th", "ingredient", rows[i]);
    ingredient.scope = "row"; tr.append(ingredient);
    for (let j = 0; j < columns.length; j++) {
      if (occupied[i][j]) continue;
      const action = actions[i][j];
      if (action) {
        const cell = el("td", "active", action.label);
        const height = action.last - i + 1;
        cell.rowSpan = height; mark(i, j, height, 1); tr.append(cell);
      } else {
        let span = 1, height = 1;
        while (j + span < columns.length && !occupied[i][j + span] && !actions[i][j + span]) span++;
        while (i + height < rows.length && actions[i + height].slice(j, j + span).every((a, k) => !a && !occupied[i + height][j + k])) height++;
        const cell = el("td", "inactive");
        cell.colSpan = span; cell.rowSpan = height; mark(i, j, height, span); tr.append(cell);
      }
    }
    body.append(tr);
  }
  table.append(body); wrap.append(table);
  const layout = el("div", "matrix-layout"), details = el("details", "matrix-details");
  details.append(el("summary", null, "Volledige bereiding"), stepList(recipe));
  layout.append(wrap, details);
  return layout;
}
function stepList(recipe, showIngredients = false) {
  const list = el("ol","step-list");
  // Toon een ingrediënt bij het eerste gebruik. Verdeelde porties staan in de staptekst.
  const rows = (recipe.card?.rows ?? []).map(row => Array.isArray(row) ? row[0] : row);
  const shown = new Set(rows.filter((n,i) => rows.indexOf(n) !== i));
  recipe.steps.forEach((s,i) => {
    const li = el("li",s.type);
    const body = el("div");
    body.append(el("b",null,s.label),el("p",null,s.text));
    const uses = s.ingredients.filter(n => !shown.has(n));
    uses.forEach(n => shown.add(n));
    if (showIngredients && uses.length) body.append(el("p","uses",uses.map(n => recipe.ingredients[n]).join(" · ")));
    li.append(el("span","number",i+1),body);list.append(li);
  });
  return list;
}
function cooking(recipe) {
  const layout = el("div","cooking-layout"), ingredients = el("section","panel"), steps = el("section","panel"), list = el("ul","checklist");
  ingredients.append(el("h2",null,"Ingrediënten"));
  const key = "recipes-checked-" + recipe.id;
  const checked = new Set(read(key,[]));
  recipe.ingredients.forEach((item,i) => {
    const li = el("li"), label = el("label"), checkbox = el("input");
    checkbox.type = "checkbox"; checkbox.checked = checked.has(i);
    checkbox.onchange = () => { checkbox.checked ? checked.add(i) : checked.delete(i); save(key,[...checked]); };
    label.append(checkbox,el("span",null,item)); li.append(label);list.append(li);
  });
  const reset = el("button",null,"Vinkjes wissen");
  reset.onclick = () => {checked.clear(); save(key,[]);list.querySelectorAll("input").forEach(i=>i.checked=false);};
  ingredients.append(list,reset); steps.append(el("h2",null,"Bereiding"),stepList(recipe,true)); layout.append(ingredients,steps);
  return layout;
}
function renderDetail(recipe) {
  const d = $("detail"); d.replaceChildren();
  const back = el("a","back","Alle recepten"); back.href = "#";
  const h = el("div","detail-head"); h.append(el("h1",null,recipe.title),el("p","detail-meta",recipeMeta(recipe)));
  const controls = el("div","detail-actions"), tabs = el("div","view-tabs");
  for (const [id,label] of [["card","Receptkaart"],["cook","Kookmodus"]]) {
    const b = el("button",null,label); b.setAttribute("aria-pressed",String(view===id)); b.onclick = () => {view=id; renderDetail(recipe);}; tabs.append(b);
  }
  const print = el("button",null,"Print"); print.onclick = () => window.print();
  controls.append(tabs,heart(recipe),print);
  if (recipe.source.url && /^https:\/\//.test(recipe.source.url)) {
    const link = el("a",null,"Origineel recept"); link.href=recipe.source.url; link.target="_blank";link.rel="noopener noreferrer"; controls.append(link);
  }
  d.dataset.view = view;
  d.append(back,h,controls,view==="card"?grid(recipe):cooking(recipe));
  if(recipe.notes) d.append(el("p","notes",recipe.notes));
  d.append(el("p","notes","Bron: "+recipe.source.name));
}
async function route() {
  const version = ++routeVersion;
  const entry = recipes.find(r => "#" + r.id === location.hash);
  if (entry && !$("library").hidden) libraryScroll = scrollY;
  $("library").hidden = !!entry;
  $("detail").hidden = !entry;
  if (!entry) {
    document.title = "Receptenboek";
    renderLibrary();
    window.scrollTo(0, libraryScroll);
    return;
  }
  document.title = entry.title + " | Receptenboek";
  const detail = $("detail");
  const back = el("a", "back", "Alle recepten"); back.href = "#";
  detail.replaceChildren(back, el("p", null, "Recept laden…"));
  try {
    let recipe = recipeCache.get(entry.id);
    if (!recipe) {
      const response = await fetch("recipes/" + encodeURIComponent(entry.id) + ".json", {cache:"no-cache"});
      if (!response.ok) throw Error(response.status);
      recipe = await response.json();
      if (recipe.id !== entry.id) throw Error("Onjuist recept");
      recipeCache.set(entry.id, recipe);
    }
    // A slow response must not overwrite a later navigation.
    if (version !== routeVersion) return;
    renderDetail(recipe);
    window.scrollTo(0, 0);
  } catch {
    if (version === routeVersion) detail.replaceChildren(back, el("p", "empty", "Dit recept kan niet worden geladen. Probeer het opnieuw."));
  }
}
const resetResults = () => { visibleLimit = 24; renderLibrary(); };
$("query").addEventListener("input",resetResults);
$("category").addEventListener("change",resetResults);
$("method").addEventListener("change",resetResults);
$("favorites").onclick=()=>{onlyFavorites=!onlyFavorites; visibleLimit=24;$("favorites").setAttribute("aria-pressed",String(onlyFavorites));renderLibrary();};
$("theme").onclick=()=>{
  const dark=document.documentElement.dataset.theme==="dark"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme: dark)").matches);
  applyTheme(dark?"light":"dark");save("recipes-theme",document.documentElement.dataset.theme);
};
function applyTheme(theme) {
  document.documentElement.dataset.theme=theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.content=theme==="dark"?"#171a18":"#ffffff");
}
const theme=read("recipes-theme",null);if(theme)applyTheme(theme);
$("add").onclick=()=>{$("add-dialog").showModal();$("recipe-url").focus();};
$("copy-import").onclick=async()=>{
  const input=$("recipe-url");
  if(!input.reportValidity()||!/^https?:\/\//i.test(input.value.trim())) { $("import-status").textContent="Gebruik een geldige http- of https-link.";return; }
  const prompt="Importeer dit recept in blokje/recipes volgens AGENTS.md en commit het: "+input.value.trim();
  try {await navigator.clipboard.writeText(prompt);$("import-status").textContent="Gekopieerd. Plak de opdracht in ChatGPT met GitHub toegang.";}
  catch {$("import-status").textContent=prompt;}
};
window.addEventListener("hashchange",route);
fetch("recipes/index.json", {cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(data=>{
  recipes=data.map(r=>({...r, searchText:normalize([r.title,r.category,r.info,r.source.name,...r.tags,r.search].join(" "))})).sort((a,b)=>a.title.localeCompare(b.title,"nl"));
  // Grootste categorie eerst, daarbinnen alfabetisch.
  const size=c=>recipes.filter(r=>r.category===c).length;
  recipes.sort((a,b)=>size(b.category)-size(a.category)||a.category.localeCompare(b.category,"nl"));
  [...new Set(recipes.map(r=>r.category))].sort().forEach(c=>{const option=el("option",null,c);option.value=c;$("category").append(option);});
  route();
}).catch(()=>{$("results").replaceChildren(el("p","empty","De recepten kunnen niet worden geladen. Probeer de pagina opnieuw."));});
