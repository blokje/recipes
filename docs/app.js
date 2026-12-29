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
  const wrap = el("div","recipe-grid"), table = el("table","recipe-matrix");
  wrap.tabIndex = 0;
  wrap.setAttribute("aria-label","Bereidingsschema, horizontaal scrollbaar");
  // Equipment-only opening instructions belong above the grid, as in the original card.
  const steps = [...recipe.steps], opening = [];
  while (steps.length && steps[0].ingredients.length === 0) opening.push(steps.shift());
  const width = Math.max(580, 280 + steps.length * 82);
  table.style.minWidth = width + "px";
  const cols = el("colgroup"), ingredientCol = el("col","ingredient-col");
  ingredientCol.style.width = "38%"; cols.append(ingredientCol);
  steps.forEach(() => cols.append(el("col"))); table.append(cols);
  const head = el("thead");
  const titleRow = el("tr"), title = el("th","matrix-title",recipe.title + (recipe.servings ? " (" + recipe.servings + ")" : ""));
  title.colSpan = steps.length + 1; titleRow.append(title); head.append(titleRow);
  const intro = recipe.info.split("Bron:")[0].trim();
  if (intro) {
    const row = el("tr"), cell = el("td","matrix-intro",intro); cell.colSpan = steps.length + 1; row.append(cell); head.append(row);
  }
  for (const step of opening) {
    const row=el("tr"), cell=el("td","matrix-intro",step.text); cell.colSpan=steps.length+1; row.append(cell); head.append(row);
  }
  table.append(head);
  const body = el("tbody"), rowCount = recipe.ingredients.length;
  const occupied = Array.from({length:rowCount},()=>steps.map(()=>false));
  const applies = (step,i) => step.ingredients.length === 0 || step.ingredients.includes(i);
  const mark = (i,j,height,width) => {
    for(let row=i;row<i+height;row++) for(let col=j;col<j+width;col++) occupied[row][col]=true;
  };
  for (let i=0; i<rowCount; i++) {
    const tr = el("tr");
    const ingredient = el("th","ingredient",recipe.ingredients[i]); ingredient.scope="row"; tr.append(ingredient);
    for(let j=0; j<steps.length; j++){
      if (occupied[i][j]) continue;
      const step=steps[j];
      if (!applies(step,i)) {
        // Merge empty rectangles in both directions. Never cover another action.
        let width=1,height=1;
        while(j+width<steps.length && !occupied[i][j+width] && !applies(steps[j+width],i)) width++;
        while(i+height<rowCount && steps.slice(j,j+width).every((s,k)=>!occupied[i+height][j+k]&&!applies(s,i+height))) height++;
        const cell=el("td","inactive");cell.colSpan=width;cell.rowSpan=height;
        mark(i,j,height,width);tr.append(cell);continue;
      }
      let length=1;
      while(i+length<rowCount && !occupied[i+length][j] && applies(step,i+length)) length++;
      const cell=el("td","active "+step.type);
      if(step.type==="oven"){
        const [temperature,...duration]=step.label.split(" · ");
        cell.append(el("strong","oven-temperature",temperature));
        if(duration.length)cell.append(el("span","oven-duration",duration.join(" · ")));
      }else cell.textContent=step.label;
      cell.rowSpan=length;cell.title=step.text;mark(i,j,length,1);tr.append(cell);
    }
    body.append(tr);
  }
  table.append(body);wrap.append(table);
  const layout=el("div","matrix-layout");
  layout.append(wrap,el("p","notes","Op een klein scherm kun je het schema horizontaal verschuiven."),el("h2",null,"Bereiding"),stepList(recipe));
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
