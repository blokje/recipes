"use strict";
/* Boodschappenlijst. Gebruikt de hulpfuncties en portieberekening uit app.js. */
const SHOPPING_HASH = "#/boodschappen";
// Gekozen aantal per recept-ID, null is het originele recept. Wordt lokaal bewaard.
const shopping = new Map();
let shoppingVersion = 0;

function loadShopping() {
  const stored = read("recipes-shopping", {});
  for (const recipe of recipes) {
    if (!Object.hasOwn(stored, recipe.id)) continue;
    const {servings, amount} = stored[recipe.id] ?? {};
    // Zijn de porties van het recept gewijzigd, dan geldt het oude aantal niet meer.
    shopping.set(recipe.id, servings === recipe.servings && amount > 0 && amount <= 99 ? amount : null);
  }
  updateShoppingCount();
}
function updateShoppingCount() {
  $("shopping-count").textContent = shopping.size || "";
  $("shopping-link").setAttribute("aria-label", "Boodschappenlijst" + (shopping.size ? ", gerechten: " + shopping.size : ""));
  $("shopping-bar").hidden = !shopping.size;
  $("shopping-bar-text").textContent = shopping.size + (shopping.size === 1 ? " recept gekozen" : " recepten gekozen");
}
function saveShopping() {
  save("recipes-shopping", Object.fromEntries(recipes.filter(r => shopping.has(r.id)).map(r => [r.id, {servings:r.servings, amount:shopping.get(r.id)}])));
  updateShoppingCount();
}
function shoppingToggle(recipe) {
  const button = el("button", "shop-toggle");
  button.type = "button";
  const update = () => {
    const selected = shopping.has(recipe.id);
    button.textContent = selected ? "✓ Op de lijst" : "+ Boodschappen";
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-label", button.textContent.slice(2) + ": " + recipe.title + (selected ? ", verwijderen" : ", toevoegen"));
  };
  button.onclick = () => {
    // Neem het aantal over dat op de receptpagina is gekozen.
    shopping.has(recipe.id) ? shopping.delete(recipe.id) : shopping.set(recipe.id, portions.get(recipe.id) ?? null);
    saveShopping(); update();
  };
  update();
  return button;
}

/** Telt gelijke ingrediënten op, alleen bij dezelfde naam en eenheid. Bij twijfel blijven regels apart. */
function shoppingItems(selection) {
  const items = new Map();
  for (const {recipe, factor} of selection) for (const line of recipe.ingredients) {
    const match = /snufje/.test(line) ? null : line.match(INGREDIENT);
    const [, first, , second, , unit] = match ?? [];
    const amount = match ? parseAmount(first) * (unit === "kg" ? 1000 : 1) : 0;
    // Teruggerekend naar 1 krijgen "2 uien" en "1 ui", of "1 kg" en "400 g", dezelfde sleutel.
    const single = (amount && !second ? scaleIngredient(line, 1 / amount) : line).toLowerCase().replace(/ naar smaak$/, "");
    const name = single.replace(new RegExp("^(ca\\.\\s*)?1\\s?(" + UNIT + "\\s)?", "u"), "");
    if (name === "water") continue;
    const key = single.replace(/\s/g, "");
    const item = items.get(key) ?? {line, amount, name, counted:!unit, total:0, titles:new Set()};
    if (unit === "kg") Object.assign(item, {line, amount});
    item.total += amount * factor;
    item.titles.add(recipe.title);
    items.set(key, item);
  }
  return [...items.values()].map(({line, amount, name, counted, total, titles}) =>
    // Losse stuks koop je heel: rond na het optellen naar boven af.
    ({text:amount ? scaleIngredient(line, (counted ? Math.ceil(total - 1e-6) : total) / amount) : line, measured:!!amount, name, titles:[...titles]}))
    .sort((a, b) => a.name.localeCompare(b.name, "nl"));
}

function renderShopping() {
  const page = $("shopping"), chosen = recipes.filter(r => shopping.has(r.id));
  const back = el("a", "back", "Alle recepten"), title = el("h1", null, "Boodschappenlijst");
  back.href = "#"; title.tabIndex = -1;
  page.replaceChildren(back, title);
  if (!chosen.length) {
    page.append(el("p", "empty", "Je lijst is leeg. Tik op de plus bij een of meer recepten."));
    return;
  }
  const layout = el("div", "cooking-layout"), dishes = el("section"), groceries = el("section"), list = el("ul", "dish-list"), items = el("div");
  const restart = () => { saveShopping(); renderShopping(); page.querySelector("h1").focus(); };
  for (const recipe of chosen) {
    const row = el("li"), link = el("a", null, recipe.title), actions = el("div", "dish-actions"), stepper = el("div", "stepper"), amount = el("output");
    link.href = "#" + recipe.id;
    stepper.setAttribute("role", "group"); stepper.setAttribute("aria-label", "Aantal voor " + recipe.title);
    const update = () => { amount.textContent = currentPortion(recipe, shopping).label; };
    const [less, more] = [[-1, "−", "Minder"], [1, "+", "Meer"]].map(([direction, sign, label]) => {
      const button = el("button", null, sign); button.type = "button"; button.setAttribute("aria-label", label);
      button.onclick = () => { changePortion(recipe, direction, shopping); saveShopping(); update(); renderShoppingItems(items, chosen); };
      return button;
    });
    const remove = el("button", "remove", "Verwijder");
    remove.setAttribute("aria-label", "Verwijder " + recipe.title);
    remove.onclick = () => { shopping.delete(recipe.id); restart(); };
    update();
    stepper.append(less, amount, more); actions.append(stepper, remove); row.append(link);
    const art = recipeArt(recipe); row.style.background = art.color; row.append(art.svg);
    if (!recipe.servings) row.append(el("p", "uses", "Aantal personen onbekend. Kies hoe vaak je het recept maakt."));
    row.append(actions); list.append(row);
  }
  const clear = el("button", "clear-list", "Lijst wissen");
  clear.onclick = () => { shopping.clear(); save("recipes-shopping-checked", []); restart(); };
  dishes.append(el("h2", null, "Gerechten"), list, clear);
  groceries.append(el("h2", null, "Boodschappen"), items);
  layout.append(dishes, groceries); page.append(layout);
  renderShoppingItems(items, chosen);
}
async function renderShoppingItems(target, chosen) {
  const version = ++shoppingVersion;
  if (!target.childElementCount) target.append(el("p", null, "Boodschappen laden…"));
  const results = await Promise.allSettled(chosen.map(r => loadRecipe(r.id)));
  // Een trage lading mag een latere keuze niet overschrijven.
  if (version !== shoppingVersion || !target.isConnected) return;
  const selection = [], failed = [];
  results.forEach((result, i) => result.status === "fulfilled"
    ? selection.push({recipe:result.value, factor:currentPortion(chosen[i], shopping).factor}) : failed.push(chosen[i].title));
  const items = shoppingItems(selection), texts = new Set(items.map(item => item.text)), key = "recipes-shopping-checked";
  // Een vinkje hoort bij de regel met hoeveelheid: is er meer of minder nodig, dan vervalt het.
  const checked = new Set(read(key, []).filter(text => failed.length || texts.has(text)));
  save(key, [...checked]);
  target.replaceChildren();
  if (failed.length) target.append(el("p", "notes", "Niet geladen en dus niet meegeteld: " + failed.join(", ") + ". Probeer de pagina opnieuw."));
  for (const measured of [true, false]) {
    const group = items.filter(item => item.measured === measured);
    if (!group.length) continue;
    if (!measured) target.append(el("h3", null, "Naar smaak of zonder hoeveelheid"));
    const list = el("ul", "checklist");
    for (const item of group) {
      const li = el("li"), label = el("label"), input = el("input"), text = el("span", null, item.text);
      input.type = "checkbox"; input.checked = checked.has(item.text);
      input.onchange = () => { input.checked ? checked.add(item.text) : checked.delete(item.text); save(key, [...checked]); };
      if (chosen.length > 1) text.append(el("small", null, item.titles.join(" · ")));
      label.append(input, text); li.append(label); list.append(li);
    }
    target.append(list);
  }
}
