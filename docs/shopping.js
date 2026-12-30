"use strict";
/* Boodschappenlijst. Gebruikt de hulpfuncties en portieberekening uit app.js en de aanbiedingen uit offers.js. */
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

// Winkelafdelingen in looproute. AISLE_WORDS: de eerste regel die past telt, dus samenstellingen
// als paprikapoeder en tomatenpuree staan boven paprika en tomaat. Zonder treffer: Overig.
const AISLES = ["Groente en fruit", "Vlees en vis", "Zuivel en koeling", "Voorraadkast", "Kruiden en bakken", "Diepvries", "Overig"];
const AISLE_WORDS = [
  ["Diepvries", /visstick|diepvries|\bijs\b/],
  ["Zuivel en koeling", /kruidenboter|roomboter|koelvers|ravioli|tortellini|gnocchi/],
  ["Voorraadkast", /bouillon|azijn|puree|tomatensaus|pastasaus|tomato frito|passata|ketjap|sojasaus|chipotle|mosterd|mayonaise|ketchup|uit pot|in blik|chips|olijfolie|(?<!f)olie\b|wijn\b|malbec|m&m|panko|pinda|stir fry sauce|honing|kokosmelk|appelcider|chilisaus|augurk/],
  ["Kruiden en bakken", /poeder|gemalen|specerij|gedroogd|bloem\b|bakmeel|suiker|cacao|chocola|vanille|kruidnagel|laurier|komijn|kerrie|oregano|nootmuskaat|venkelzaad|baharat|garam masala|kurkuma|kaneel|(?<!rode )peper\b|\bzout|kruiden\b|bakpoeder|gist\b/],
  ["Groente en fruit", /aardappel|krieltje|\bui(en)?\b|bosui|sjalot|knoflook|tomaat|tomaten|paprika|courgette|aubergine|komkommer|prei\b|wortel|\bpeen|winterpe|kool\b|broccoli|spinazie|andijvie|champignon|paddenstoel|wokgroente|roerbakmix|rode peper|sperzieboon|sperziebonen|\bsla\b|veldsla|rucola|avocado|limoen|citroen|sinaasappel|appel|peer|peren|peterselie|basilicum|koriander|bieslook|munt\b|tijm|rozemarijn|gember|selderij|venkel/],
  ["Vlees en vis", /gehakt|kip|drumstick|worst|spek|ham\b|rund|varken|biefstuk|riblap|zalm|kabeljauw|tonijn|garnal|\bvis/],
  ["Zuivel en koeling", /kaas|yoghurt|melk|room\b|boter\b|eieren|\bei\b|ricotta|mozzarella|feta|creme fraiche|kwark|hummus/],
  ["Voorraadkast", /pasta|spaghetti|macaroni|lasagne|rijst|couscous|linzen|bonen|kikkererwt|noedel|wrap|tortilla|brood|naan|noten/]
];
// Toelichting tussen haakjes telt niet mee, zoals "(met tijm en oregano)".
const aisleOf = name => AISLE_WORDS.find(([, words]) => words.test(normalize(name).replace(/\(.*?\)/g, "")))?.[0] ?? "Overig";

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
    ({text:amount ? scaleIngredient(line, (counted ? Math.ceil(total - 1e-6) : total) / amount) : line, name, titles:[...titles]}))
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
  for (const item of items) item.offers = ingredientOffers(item.text);
  const stores = Object.values(STORES).map(({name}) => [name, items.filter(item => item.offers.some(o => o.store === name)).length]).filter(([, count]) => count);
  if (stores.length) target.append(el("p", "notes", "Boodschappen in de aanbieding: " + stores.map(([name, count]) => name + " " + count).join(", ") + "."));
  for (const aisle of AISLES) {
    const group = items.filter(item => aisleOf(item.name) === aisle);
    if (!group.length) continue;
    target.append(el("h3", null, aisle));
    const list = el("ul", "checklist");
    for (const item of group) {
      const li = el("li"), label = el("label"), input = el("input"), text = el("span", null, item.text);
      input.type = "checkbox"; input.checked = checked.has(item.text);
      input.onchange = () => { input.checked ? checked.add(item.text) : checked.delete(item.text); save(key, [...checked]); };
      if (chosen.length > 1) text.append(el("small", null, item.titles.join(" · ")));
      if (item.offers.length) text.append(el("small", "offer", "Aanbieding: " + item.offers.map(o => o.store + " (" + o.title + ")").join(", ")));
      label.append(input, text); li.append(label); list.append(li);
    }
    target.append(list);
  }
}
