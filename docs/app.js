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
let view = "card";
function toggleFavorite(id) {
  favorites.has(id) ? favorites.delete(id) : favorites.add(id);
  save("recipes-favorites", [...favorites]);
}
function heart(recipe) {
  const selected = favorites.has(recipe.id);
  const button = el("button", "heart", selected ? "♥" : "♡");
  button.type = "button";
  button.setAttribute("aria-label", selected ? "Verwijder uit favorieten" : "Bewaar als favoriet");
  button.setAttribute("aria-pressed", String(selected));
  button.onclick = () => {
    toggleFavorite(recipe.id);
    button.textContent = favorites.has(recipe.id) ? "♥" : "♡";
    button.setAttribute("aria-pressed", String(favorites.has(recipe.id)));
    button.setAttribute("aria-label", favorites.has(recipe.id) ? "Verwijder uit favorieten" : "Bewaar als favoriet");
    if (onlyFavorites && !$("library").hidden) renderLibrary();
  };
  return button;
}
function renderLibrary() {
  const terms = normalize($("query").value).trim().split(/\s+/).filter(Boolean);
  const matches = recipes.filter(r => {
    const searchable = normalize([r.title, r.category, r.info, r.source.name, ...r.ingredients, ...r.tags, ...r.steps.map(s => s.text)].join(" "));
    return terms.every(t => searchable.includes(t)) &&
      (!$("category").value || r.category === $("category").value) &&
      (!$("method").value || r.tags.includes($("method").value)) &&
      (!onlyFavorites || favorites.has(r.id));
  });
  $("count").textContent = matches.length + (matches.length === 1 ? " recept" : " recepten");
  $("results").replaceChildren();
  if (!matches.length) $("results").append(el("p","empty","Geen recepten gevonden. Probeer een andere zoekterm."));
  for (const recipe of matches) {
    const card = el("article","recipe"), top = el("div","recipe-top");
    top.append(el("span","source",recipe.source.name),heart(recipe));
    const h = el("h3"), link = el("a",null,recipe.title);
    link.href = "#" + recipe.id;
    h.append(link);
    const meta = [recipe.servings, recipe.info.split("Bron:")[0].trim()].filter(Boolean).join(" · ");
    const tags = el("div","tags");
    [recipe.category,...recipe.tags].forEach(t => tags.append(el("span","tag",t)));
    card.append(top,h,el("p","meta",meta),tags);
    $("results").append(card);
  }
}
function grid(recipe) {
  const wrap = el("div","recipe-grid"), table = el("table");
  wrap.tabIndex = 0;
  wrap.setAttribute("aria-label","Bereidingsschema, horizontaal scrollbaar");
  table.style.minWidth = Math.max(640, 200 + recipe.steps.length * 175) + "px";
  const head = el("thead"), row = el("tr"), ingredientHead = el("th","ingredient-head","Ingrediënten");
  ingredientHead.scope = "col"; row.append(ingredientHead);
  recipe.steps.forEach((s,i) => {
    const th = el("th","step " + s.type,(i+1) + ". " + s.label);
    th.scope = "col"; row.append(th);
  });
  head.append(row); table.append(head);
  const body = el("tbody"), covered = recipe.steps.map(() => 0);
  const spans = recipe.ingredients.map((_,i) => {
    const usage = recipe.steps.map((s,j) => s.ingredients.includes(i) ? j : -1).filter(j => j >= 0);
    return [usage[0] ?? Infinity,usage.at(-1) ?? -1];
  });
  recipe.ingredients.forEach((ingredient,i) => {
    const tr = el("tr");
    tr.append(el("td","ingredient",ingredient));
    recipe.steps.forEach((s,j) => {
      if (covered[j] > 0) { covered[j]--; return; }
      if (!s.ingredients.includes(i)) {
        tr.append(el("td", j > spans[i][0] && j < spans[i][1] ? "span" : "inactive"));
        return;
      }
      let length = 1;
      while (i+length < recipe.ingredients.length && s.ingredients.includes(i+length)) length++;
      const cell = el("td","active " + s.type,i === Math.min(...s.ingredients) ? s.text : s.label);
      cell.rowSpan = length; cell.title = s.text; covered[j] = length-1;
      tr.append(cell);
    });
    body.append(tr);
  });
  table.append(body);wrap.append(table);
  // Complete instructions are displayed directly below the matrix, including steps without ingredients.
  const layout = el("div"); layout.append(wrap,el("p","notes","Op een klein scherm kun je het schema horizontaal verschuiven."),stepList(recipe));
  return layout;
}
function stepList(recipe) {
  const list = el("ol","step-list");
  recipe.steps.forEach((s,i) => {
    const li = el("li",s.type);
    li.append(el("b",null,(i+1)+". "+s.label),el("p",null,s.text));list.append(li);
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
  ingredients.append(list,reset); steps.append(el("h2",null,"Bereiding"),stepList(recipe)); layout.append(ingredients,steps);
  return layout;
}
function renderDetail(recipe) {
  const d = $("detail"); d.replaceChildren();
  const back = el("a","back","‹ Alle recepten"); back.href = "#";
  const h = el("div","detail-head"); h.append(el("span","tag",recipe.category),el("h1",null,recipe.title),el("p","detail-meta",[recipe.servings,recipe.info].filter(Boolean).join(" · ")));
  const controls = el("div","detail-actions"), tabs = el("div","view-tabs");
  for (const [id,label] of [["card","Receptkaart"],["cook","Kookmodus"]]) {
    const b = el("button",null,label); b.setAttribute("aria-pressed",String(view===id)); b.onclick = () => {view=id; renderDetail(recipe);}; tabs.append(b);
  }
  const print = el("button",null,"Print"); print.onclick = () => window.print();
  controls.append(tabs,heart(recipe),print);
  if (recipe.source.url && /^https:\/\//.test(recipe.source.url)) {
    const link = el("a",null,"Origineel recept ↗"); link.href=recipe.source.url; link.target="_blank";link.rel="noopener noreferrer"; controls.append(link);
  }
  d.append(back,h,controls,view==="card"?grid(recipe):cooking(recipe));
  if(recipe.notes) d.append(el("p","notes",recipe.notes));
  d.append(el("p","notes","Bron: "+recipe.source.name));
}
function route() {
  const recipe = recipes.find(r => "#" + r.id === location.hash);
  $("library").hidden = !!recipe; $("detail").hidden = !recipe;
  if(recipe) { document.title=recipe.title+" | Receptenboek";renderDetail(recipe); }
  else {document.title="Receptenboek";renderLibrary();}
  window.scrollTo(0,0);
}
$("query").addEventListener("input",renderLibrary);
$("category").addEventListener("change",renderLibrary);
$("method").addEventListener("change",renderLibrary);
$("favorites").onclick=()=>{onlyFavorites=!onlyFavorites;$("favorites").setAttribute("aria-pressed",String(onlyFavorites));renderLibrary();};
$("theme").onclick=()=>{
  const dark=document.documentElement.dataset.theme==="dark"||(!document.documentElement.dataset.theme&&matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme=dark?"light":"dark";save("recipes-theme",document.documentElement.dataset.theme);
};
const theme=read("recipes-theme",null);if(theme)document.documentElement.dataset.theme=theme;
$("add").onclick=()=>{$("add-dialog").showModal();$("recipe-url").focus();};
$("copy-import").onclick=async()=>{
  const input=$("recipe-url");
  if(!input.reportValidity()||!/^https?:\/\//i.test(input.value.trim())) { $("import-status").textContent="Gebruik een geldige http- of https-link.";return; }
  const prompt="Importeer dit recept in blokje/recipes volgens AGENTS.md en commit het: "+input.value.trim();
  try {await navigator.clipboard.writeText(prompt);$("import-status").textContent="Gekopieerd. Plak de opdracht in ChatGPT met GitHub toegang.";}
  catch {$("import-status").textContent=prompt;}
};
window.addEventListener("hashchange",route);
fetch("recipes.json").then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(data=>{
  recipes=data.sort((a,b)=>a.title.localeCompare(b.title,"nl"));
  [...new Set(recipes.map(r=>r.category))].sort().forEach(c=>{const option=el("option",null,c);option.value=c;$("category").append(option);});
  route();
}).catch(()=>{$("results").replaceChildren(el("p","empty","De recepten kunnen niet worden geladen. Probeer de pagina opnieuw."));});
