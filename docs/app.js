"use strict";
const $ = id => document.getElementById(id);
const unsaved = new Map(); // waarden die de browser niet wilde bewaren, gelden zolang de pagina open is
/** Leest een bewaarde waarde. Heeft die een andere vorm dan de terugvalwaarde (lijst of object), dan geldt de terugvalwaarde. */
function read(key, fallback) {
  try {
    const value = JSON.parse(unsaved.get(key) ?? localStorage.getItem(key)) ?? fallback;
    const sameShape = fallback === null || (typeof value === "object" && Array.isArray(value) === Array.isArray(fallback));
    return sameShape ? value : fallback;
  } catch { return fallback; }
}
function save(key, value) {
  const text = JSON.stringify(value);
  try { localStorage.setItem(key, text); unsaved.delete(key); } catch { unsaved.set(key, text); }
}
/** Past één waarde aan in een bewaarde lijst, op basis van wat er nu in de opslag staat. */
function setStored(key, value, on) {
  const values = new Set(read(key, []));
  on ? values.add(value) : values.delete(value);
  save(key, [...values]);
  return values;
}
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
const recipeMeta = recipe => [recipe.servings, recipe.info.split("Bron:")[0].trim().replace(/\.$/, "")].filter(Boolean).join(" · ");

// Hoeveelheden omrekenen. Alleen de getoonde tekst verandert, het recept zelf blijft intact.
const portions = new Map(); // gekozen aantal (of vermenigvuldiging) per recept, zolang de pagina open is
const NUMBER = "(?:\\d+(?:[.,]\\d+)?(?:\\s?[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])";
const AMOUNT = `(?<![\\p{L}\\d.,])(${NUMBER})(?:(\\s?(?:-|–|à|tot)\\s?)(${NUMBER}))?`;
const UNIT = "(?:kg|g|ml|dl|l|el|tl|teen|tenen|teentjes?)(?![\\p{L}\\d])";
const FRACTIONS = {"⅛":1/8, "¼":1/4, "⅓":1/3, "½":1/2, "⅔":2/3, "¾":3/4};
// Enkelvoud en meervoud, voor ingrediënten die per stuk worden geteld.
const PLURALS = [["ui","uien"],["bosui","bosuien"],["teen","tenen"],["teentje","teentjes"],["takje","takjes"],["ei","eieren"],
  ["wortel","wortels"],["aardappel","aardappelen"],["tomaat","tomaten"],["paprika","paprika's"],["courgette","courgettes"],
  ["komkommer","komkommers"],["prei","preien"],["avocado","avocado's"],["limoen","limoenen"],["citroen","citroenen"],
  ["bloemkool","bloemkolen"],["rodekool","rodekolen"],["krop","kroppen"],["visstick","vissticks"],["kruidnagel","kruidnagels"],
  ["varkensbraadworst","varkensbraadworsten"],["runderbouillonblokje","runderbouillonblokjes"],["vanillestokje","vanillestokjes"],
  ["gedroogd laurierblaadje","gedroogde laurierblaadjes"],["specerijenmix","specerijenmixen"],
  ["sinaasappel","sinaasappels"],["sjalot","sjalotten"],["mininaan","mininaans"],["hamburgerbroodje","hamburgerbroodjes"],
  ["plakje","plakjes"],["augurk","augurken"],["rode peper","rode pepers"]];
const parseAmount = text => {
  const fraction = text.match(/[½¼¾⅓⅔⅛]/)?.[0];
  return (parseFloat(text.replace(",", ".")) || 0) + (fraction ? FRACTIONS[fraction] : 0);
};
function formatAmount(value, unit) {
  if (/^(g|ml)$/.test(unit)) return String(value >= 50 ? Math.round(value / 5) * 5 : Math.max(1, Math.round(value)));
  if (/^(kg|dl|l)$/.test(unit)) return String(Math.max(.05, Math.round(value * 20) / 20)).replace(".", ",");
  if (value >= 10) return String(Math.round(value));
  // Lepels en delen van een stuk krijgen fijne breuken, meerdere stuks alleen halven.
  const whole = Math.floor(value), rest = value - whole;
  const steps = value > 1 && !/^[et]l$/.test(unit) ? [[0,""],[.5,"½"],[1,""]]
    : [[0,""],...Object.entries(FRACTIONS).filter(([sign]) => !whole || sign !== "⅛").map(([sign, n]) => [n, sign]),[1,""]];
  const [part, sign] = steps.filter(([n]) => whole || n).reduce((a, b) => Math.abs(b[0] - rest) <= Math.abs(a[0] - rest) ? b : a);
  const total = part === 1 ? whole + 1 : whole;
  return (total || "") + sign;
}
function scaleAmount(first, separator, second, unit, factor) {
  let low = parseAmount(first) * factor, high = second ? parseAmount(second) * factor : low;
  if (unit === "kg" && high < 1) { low *= 1000; high *= 1000; unit = "g"; }
  const a = formatAmount(low, unit), b = formatAmount(high, unit);
  return {text: second && a !== b ? a + separator + b : b, value: parseAmount(b), unit};
}
const INGREDIENT = new RegExp(AMOUNT + "(?!\\s?[\\d½¼¾⅓⅔⅛%]|\\s+van (?:de|het)\\s)(\\s?)(" + UNIT + ")?", "u");
// In een ingrediëntregel telt het eerste getal; bij "½ van de 175 g" is dat 175.
function scaleIngredient(text, factor) {
  const match = text.match(INGREDIENT);
  if (!match || /snufje/.test(text)) return text;
  const [all, first, separator, second, space, unit = ""] = match;
  const amount = scaleAmount(first, separator, second, unit, factor);
  const counted = !unit || /^te/.test(unit);
  let rest = (counted ? unit : "") + text.slice(match.index + all.length);
  if (counted) {
    const target = amount.value < 2 ? 0 : 1;
    // Langste woorden eerst; tekst na een komma of haakje hoort niet bij het aantal.
    const words = PLURALS.flat().sort((a, b) => b.length - a.length).join("|");
    rest = rest.replace(new RegExp("^([^,(]*?)(?<![\\p{L}-])(" + words + ")(?![\\p{L}'])", "u"),
      (_, before, word) => before + PLURALS.find(pair => pair.includes(word))[target]);
  }
  return text.slice(0, match.index) + amount.text + space + (counted ? "" : amount.unit) + rest;
}
// In lopende tekst alleen getallen met een keukenmaat, dus geen tijden, graden of centimeters.
const scaleText = (text, factor) => text.replace(new RegExp(AMOUNT + "(\\s?)(" + UNIT + ")", "gu"),
  (_, first, separator, second, space, unit) => {
    const amount = scaleAmount(first, separator, second, unit, factor);
    const pair = PLURALS.find(words => words.includes(unit));
    return amount.text + space + (pair ? pair[amount.value < 2 ? 0 : 1] : amount.unit);
  });
// Bij een bereik zoals "3 tot 4 personen" blijft het originele recept de middelste stand.
function servingInfo(recipe) {
  const match = recipe.servings?.match(/^(\d+)(?:\s*(?:tot|à|-|–)\s*(\d+))?\s+(.+)$/);
  return match ? {low:Number(match[1]), high:Number(match[2] ?? match[1]), unit:match[3], step:1}
    : {low:1, high:1, unit:"", step:.5};
}
function currentPortion(recipe, chosenPortions = portions) {
  const {low, high, unit} = servingInfo(recipe), chosen = chosenPortions.get(recipe.id);
  const factor = chosen == null ? 1 : chosen / (chosen < low ? low : high);
  const label = unit ? chosen == null ? recipe.servings
      : chosen + " " + (chosen === 1 ? {personen:"persoon", stukken:"stuk"}[unit] ?? unit : unit)
    : formatAmount(chosen ?? 1, "") + "× recept";
  return {factor, label};
}
function changePortion(recipe, direction, chosenPortions = portions) {
  const {low, high, step} = servingInfo(recipe), chosen = chosenPortions.get(recipe.id);
  const next = (chosen ?? (direction < 0 ? low : high)) + direction * step;
  if (next < step || next > 99) return;
  chosenPortions.set(recipe.id, next >= low && next <= high ? null : next);
}
function scaleRecipe(recipe) {
  const {factor, label} = currentPortion(recipe);
  if (factor === 1) return recipe;
  const text = value => scaleText(value, factor);
  return {...recipe, servings:label, notes:recipe.notes && text(recipe.notes),
    ingredients:recipe.ingredients.map(item => scaleIngredient(item, factor)),
    steps:recipe.steps.map(step => ({...step, text:text(step.text)})),
    card:recipe.card && {...recipe.card, setup:recipe.card.setup.map(text),
      rows:recipe.card.rows.map(row => Array.isArray(row) ? [row[0], scaleIngredient(row[1], factor)] : row),
      columns:recipe.card.columns.map(column => column.map(([first, last, action]) => [first, last, text(action)]))}};
}

function toggleFavorite(id) {
  favorites = setStored("recipes-favorites", id, !favorites.has(id));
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
  // Zonder zoekopdracht of filter staat elke dag een ander recept breed bovenaan.
  const today = new Date(), day = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 864e5);
  const featured = terms.length || $("category").value || $("method").value || onlyFavorites ? null : recipes[day % recipes.length];
  if (featured) matches.unshift(...matches.splice(matches.indexOf(featured), 1));
  $("results").replaceChildren();
  if (!matches.length) $("results").append(el("p","empty","Geen recepten gevonden. Probeer een andere zoekterm."));
  for (const recipe of matches.slice(0, visibleLimit)) {
    const card = el("article", recipe === featured ? "recipe featured" : "recipe"), art = recipeArt(recipe);
    card.style.background = art.color;
    const h = el("h3"), link = el("a",null,recipe.title);
    link.href = "#" + recipe.id;
    h.append(link);
    card.append(art.svg,h,el("p","meta",[recipe === featured ? "Tip van vandaag" : recipe.category,recipe.servings].filter(Boolean).join(" · ")),shoppingToggle(recipe),heart(recipe));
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
    checkbox.onchange = () => setStored(key, i, checkbox.checked);
    label.append(checkbox,el("span",null,item)); li.append(label);list.append(li);
  });
  const reset = el("button",null,"Vinkjes wissen");
  reset.onclick = () => {save(key,[]);list.querySelectorAll("input").forEach(i=>i.checked=false);};
  ingredients.append(list,reset); steps.append(el("h2",null,"Bereiding"),stepList(recipe,true)); layout.append(ingredients,steps);
  return layout;
}
function renderDetail(recipe) {
  const d = $("detail"); d.replaceChildren();
  // Staat het recept op de boodschappenlijst, dan is het aantal daar en hier hetzelfde.
  if (shopping.has(recipe.id)) portions.set(recipe.id, shopping.get(recipe.id));
  const back = el("a","back","Alle recepten"); back.href = "#";
  const h = el("div","detail-head"); h.append(el("h1",null,recipe.title),el("p","detail-meta"));
  const art = recipeArt(recipe); h.style.background = art.color; h.append(art.svg);
  const content = el("div");
  const controls = el("div","detail-actions"), tabs = el("div","view-tabs");
  for (const [id,label] of [["card","Receptkaart"],["cook","Kookmodus"]]) {
    const b = el("button",null,label); b.setAttribute("aria-pressed",String(view===id)); b.onclick = () => {view=id; renderDetail(recipe);}; tabs.append(b);
  }
  const stepper = el("div","stepper"), amount = el("output");
  stepper.setAttribute("role","group"); stepper.setAttribute("aria-label","Hoeveelheden aanpassen");
  const [less, more] = [[-1,"−","Minder"],[1,"+","Meer"]].map(([direction,sign,label]) => {
    const b = el("button",null,sign); b.type = "button"; b.setAttribute("aria-label",label);
    b.onclick = () => { changePortion(recipe,direction); loadShopping(); if (shopping.has(recipe.id)) { shopping.set(recipe.id, portions.get(recipe.id) ?? null); saveShopping(); } fill(); };
    return b;
  });
  stepper.append(less,amount,more);
  const print = el("button",null,"Print"); print.onclick = () => window.print();
  controls.append(tabs,stepper,heart(recipe),shoppingToggle(recipe),print);
  if (recipe.source.url && /^https:\/\//.test(recipe.source.url)) {
    const link = el("a",null,"Origineel recept"); link.href=recipe.source.url; link.target="_blank";link.rel="noopener noreferrer"; controls.append(link);
  }
  d.dataset.view = view;
  // Alleen de inhoud wordt ververst, zodat de focus op de plus- of minknop blijft.
  const fill = () => {
    const open = content.querySelector("details")?.open, left = content.querySelector(".recipe-grid")?.scrollLeft;
    const scaled = scaleRecipe(recipe), {label} = currentPortion(recipe);
    amount.textContent = label;
    h.querySelector(".detail-meta").textContent = recipeMeta(scaled);
    content.replaceChildren(view==="card"?grid(scaled):cooking(scaled));
    if (scaled !== recipe) content.append(el("p","notes","Hoeveelheden zijn omgerekend en afgerond. Tijden, temperatuur en de maat van pan of schaal zijn niet aangepast."));
    if (scaled.notes) content.append(el("p","notes",scaled.notes));
    if (open) content.querySelector("details").open = true;
    if (left) content.querySelector(".recipe-grid").scrollLeft = left;
  };
  fill();
  d.append(back,h,controls,content,el("p","notes","Bron: "+recipe.source.name));
}
async function loadRecipe(id) {
  let recipe = recipeCache.get(id);
  if (!recipe) {
    const response = await fetch("recipes/" + encodeURIComponent(id) + ".json", {cache:"no-cache"});
    if (!response.ok) throw Error(response.status);
    recipe = await response.json();
    if (recipe.id !== id) throw Error("Onjuist recept");
    recipeCache.set(id, recipe);
  }
  return recipe;
}
async function route() {
  try { await showRoute(); }
  catch (error) {
    console.error(error);
    const back = el("a", "back", "Alle recepten"); back.href = "#";
    const page = ["detail", "shopping", "weekmenu"].find(id => !$(id).hidden);
    $(page ?? "results").replaceChildren(...page ? [back] : [], el("p", "empty", "Deze pagina kan niet worden getoond. Laad de pagina opnieuw."));
  }
}
async function showRoute() {
  const version = ++routeVersion;
  const entry = recipes.find(r => "#" + r.id === location.hash);
  const isShopping = location.hash === SHOPPING_HASH, isWeek = location.hash === WEEK_HASH;
  if ((entry || isShopping || isWeek) && !$("library").hidden) libraryScroll = scrollY;
  $("library").hidden = !!entry || isShopping || isWeek;
  $("detail").hidden = !entry;
  $("shopping").hidden = !isShopping;
  $("weekmenu").hidden = !isWeek;
  if ($("pick-dialog").open) $("pick-dialog").close();
  if (isWeek) {
    document.title = "Weekmenu | Receptenboek";
    renderWeek();
    window.scrollTo(0, 0);
    return;
  }
  if (isShopping) {
    document.title = "Boodschappenlijst | Receptenboek";
    renderShopping();
    window.scrollTo(0, 0);
    return;
  }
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
    const recipe = await loadRecipe(entry.id);
    // A slow response must not overwrite a later navigation.
    if (version !== routeVersion) return;
    renderDetail(recipe);
    window.scrollTo(0, 0);
  } catch {
    if (version === routeVersion) detail.replaceChildren(back, el("p", "empty", "Dit recept kan niet worden geladen. Probeer het opnieuw."));
  }
}
/** Neemt wijzigingen uit een ander tabblad over en ververst wat er in beeld is. */
function syncStorage() {
  if (!recipes.length) return;
  favorites = new Set(read("recipes-favorites", []));
  loadShopping(); loadWeek();
  const top = scrollY, recipe = recipeCache.get(location.hash.slice(1));
  if (!$("library").hidden) renderLibrary();
  else if (!$("shopping").hidden) renderShopping();
  else if (!$("weekmenu").hidden) {
    // Half ingevulde aanbiedingen mogen niet verdwijnen.
    if (![...$("weekmenu").querySelectorAll("textarea")].some(area => area.value)) renderWeek();
  } else if (recipe) {
    const open = $("detail").querySelector("details")?.open;
    renderDetail(recipe);
    if (open) $("detail").querySelector("details").open = true;
  }
  window.scrollTo(0, top);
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
$("pick-query").addEventListener("input",renderPicker);
$("pick-offers").addEventListener("change",renderPicker);
$("add").onclick=()=>{$("add-dialog").showModal();$("recipe-url").focus();};
$("copy-import").onclick=async()=>{
  const input=$("recipe-url");
  if(!input.reportValidity()||!/^https?:\/\//i.test(input.value.trim())) { $("import-status").textContent="Gebruik een geldige http- of https-link.";return; }
  const prompt="Importeer dit recept in blokje/recipes volgens AGENTS.md en commit het: "+input.value.trim();
  try {await navigator.clipboard.writeText(prompt);$("import-status").textContent="Gekopieerd. Plak de opdracht in ChatGPT met GitHub toegang.";}
  catch {$("import-status").textContent=prompt;}
};
window.addEventListener("hashchange",route);
window.addEventListener("storage",event=>{if(event.key===null||(event.key.startsWith("recipes-")&&event.key!=="recipes-theme"))syncStorage();});
// Een pagina die via de terugknop uit het geheugen komt, heeft tussentijdse wijzigingen gemist.
window.addEventListener("pageshow",event=>{if(event.persisted)syncStorage();});
fetch("recipes/index.json", {cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(data=>{
  recipes=data.map(r=>({...r, searchText:normalize([r.title,r.category,r.info,r.source.name,...r.tags,...r.ingredients,r.search].join(" "))})).sort((a,b)=>a.title.localeCompare(b.title,"nl"));
  [...new Set(recipes.map(r=>r.category))].sort().forEach(c=>{const option=el("option",null,c);option.value=c;$("category").append(option);});
  loadShopping();
  loadWeek();
  route();
}).catch(()=>{$("results").replaceChildren(el("p","empty","De recepten kunnen niet worden geladen. Probeer de pagina opnieuw."));});
