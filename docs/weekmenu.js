"use strict";
/* Weekmenu. Gebruikt de hulpfuncties uit app.js, de lijst uit shopping.js en de aanbiedingen uit offers.js. */
const WEEK_HASH = "#/weekmenu";
// Gekozen recept-ID's per datum (jjjj-mm-dd). Wordt lokaal bewaard.
let weekMenu = {}, weekStart = null, pickDate = null;

const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const mondayOf = date => addDays(date, -((date.getDay() + 6) % 7));
const showDate = (date, options) => date.toLocaleDateString("nl-NL", options);
const shortDate = key => showDate(new Date(key + "T12:00"), {day:"numeric", month:"short"});
const weekDates = start => Array.from({length:7}, (_, i) => addDays(start, i));
const dishesOn = key => (weekMenu[key] ?? []).map(id => recipes.find(r => r.id === id)).filter(Boolean);
const dishesInWeek = start => weekDates(start).flatMap(date => dishesOn(dateKey(date)));
const upcomingDishes = () => weekDates(weekStart).map(dateKey).filter(key => key >= dateKey(new Date())).flatMap(dishesOn);
/** Leest het weekmenu uit de opslag, ook vóór elke wijziging. Dagen zonder geldige lijst vervallen. */
function loadWeek() {
  weekMenu = Object.fromEntries(Object.entries(read("recipes-weekmenu", {})).filter(([, ids]) => Array.isArray(ids)));
}
const saveWeek = () => save("recipes-weekmenu", weekMenu);
function weekOffers() {
  const first = dateKey(weekStart), today = dateKey(new Date());
  return offersBetween(first > today ? first : today, dateKey(addDays(weekStart, 6)));
}
function addDish(key, id) {
  loadWeek();
  weekMenu[key] = [...new Set([...weekMenu[key] ?? [], id])];
  saveWeek();
}

/** Vult lege dagen vanaf vandaag, het liefst met steeds andere producten uit de aanbieding. */
function fillWeek() {
  loadWeek();
  const today = dateKey(new Date()), available = weekOffers(), usedProducts = new Set();
  const chosen = new Set(dishesInWeek(weekStart)), recent = new Set(dishesInWeek(addDays(weekStart, -7)));
  for (const recipe of chosen) for (const product of recipeOffers(recipe, available).keys()) usedProducts.add(product);
  for (const date of weekDates(weekStart)) {
    const key = dateKey(date);
    if (key < today || dishesOn(key).length) continue;
    const options = recipes.filter(r => r.category === "Hoofdgerecht" && !chosen.has(r)).map(recipe => {
      const products = [...recipeOffers(recipe, available).keys()];
      return {recipe, products, score:products.filter(p => !usedProducts.has(p)).length - (recent.has(recipe) ? 100 : 0) + Math.random() / 2};
    }).sort((a, b) => b.score - a.score);
    if (!options.length) break;
    const [{recipe, products}] = options;
    chosen.add(recipe); products.forEach(p => usedProducts.add(p));
    addDish(key, recipe.id);
  }
}
/** Zet de gerechten vanaf vandaag op de lijst. Een gerecht dat vaker in de week staat, krijgt evenredig meer porties. Eigen aantallen blijven staan. */
function weekToShopping() {
  loadWeek(); loadShopping();
  const counts = new Map();
  for (const recipe of upcomingDishes()) counts.set(recipe, (counts.get(recipe) ?? 0) + 1);
  for (const [recipe, count] of counts) if (shopping.get(recipe.id) == null)
    shopping.set(recipe.id, count > 1 ? servingInfo(recipe).high * count : null);
  saveShopping();
  location.hash = SHOPPING_HASH;
}

function renderWeek() {
  weekStart ??= mondayOf(new Date());
  const page = $("weekmenu"), today = dateKey(new Date()), available = weekOffers(), sunday = addDays(weekStart, 6);
  const back = el("a", "back", "Alle recepten"), nav = el("div", "week-nav"), actions = el("div", "week-actions"), days = el("ol", "week-days");
  back.href = "#";
  const step = (text, label, days) => {
    const button = el("button", null, text); button.type = "button"; button.setAttribute("aria-label", label);
    button.onclick = () => { weekStart = addDays(weekStart, days); renderWeek(); page.querySelector(`[aria-label="${label}"]`).focus(); };
    return button;
  };
  const range = el("output", null, showDate(weekStart, {day:"numeric", month:"short"}) + " t/m " + showDate(sunday, {day:"numeric", month:"short"}));
  nav.append(step("‹", "Vorige week", -7), range, step("›", "Volgende week", 7));
  for (const date of weekDates(weekStart)) {
    const key = dateKey(date), day = el("li"), dishes = dishesOn(key), name = showDate(date, {weekday:"long", day:"numeric", month:"long"});
    day.dataset.day = key;
    const head = el("h2", null, name);
    if (key === today) { day.className = "today"; head.append(el("small", null, "Vandaag")); }
    const add = el("button", "add-dish", dishes.length ? "+ Nog een gerecht" : "+ Kies gerecht"); add.type = "button";
    add.setAttribute("aria-label", add.textContent.slice(2) + " voor " + name);
    add.onclick = () => openPicker(key, name);
    day.append(head);
    for (const recipe of dishes) {
      const row = el("div", "week-dish"), art = recipeArt(recipe), link = el("a", null, recipe.title), remove = el("button", "quiet", "×");
      const found = key < today ? new Map() : recipeOffers(recipe, available.filter(offer => offer.until >= key));
      link.href = "#" + recipe.id; row.style.background = art.color;
      remove.type = "button"; remove.setAttribute("aria-label", "Verwijder " + recipe.title + " van " + name);
      remove.onclick = () => {
        loadWeek();
        weekMenu[key] = (weekMenu[key] ?? []).filter(id => id !== recipe.id);
        if (!weekMenu[key].length) delete weekMenu[key];
        saveWeek(); renderWeek(); focusDay(key);
      };
      const text = el("div"); text.append(link);
      if (found.size) text.append(el("p", "offer-line", "Aanbieding: " + offerSummary(found)));
      row.append(art.svg, text, remove); day.append(row);
    }
    day.append(add); days.append(day);
  }
  if (dateKey(sunday) >= today) {
    const fill = el("button", null, "Vul lege dagen"); fill.type = "button";
    fill.disabled = !weekDates(weekStart).some(date => dateKey(date) >= today && !dishesOn(dateKey(date)).length);
    fill.onclick = () => { fillWeek(); renderWeek(); page.querySelector("h1").focus(); };
    actions.append(fill);
  }
  const shop = el("button", "primary", "Zet op boodschappenlijst"); shop.type = "button";
  shop.disabled = !upcomingDishes().length; shop.onclick = weekToShopping;
  actions.append(shop);
  const title = el("h1", null, "Weekmenu"); title.tabIndex = -1;
  page.replaceChildren(back, title, nav, actions, days, renderOffers(available));
}
const focusDay = key => $("weekmenu").querySelector(`[data-day="${key}"] .add-dish`)?.focus();

function renderOffers(available) {
  const section = el("section", "week-offers"), known = new Set(recipes.flatMap(r => r.ingredients.flatMap(productsIn)));
  section.append(el("h2", null, "Aanbiedingen voor je recepten"));
  for (const [id, {name}] of Object.entries(STORES)) {
    const all = available.filter(offer => offer.store === name), useful = all.filter(offer => offer.products.some(p => known.has(p)));
    section.append(el("h3", null, name));
    const list = el("ul", "offer-list");
    list.append(...useful.map(offer => el("li", null, offer.title)));
    if (useful.length) section.append(el("p", "notes", "Geldig t/m " + shortDate(useful[0].until)), list);
    else section.append(el("p", "notes", all.length ? "Geen passende aanbiedingen voor deze week." : "Nog geen aanbiedingen geplakt voor deze week."));
    section.append(pasteForm(id));
  }
  return section;
}
function pasteForm(id) {
  const {name, url, lastDay} = STORES[id], details = el("details"), form = el("form", "paste-form"), today = new Date();
  const link = el("a", null, "Open de aanbiedingen van " + name), area = el("textarea"), until = el("input"), submit = el("button", null, "Bewaar"), status = el("p", "notes");
  link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer";
  area.rows = 5; area.required = true; area.placeholder = "Kipdijfilet\nBroccoli";
  until.type = "date"; until.required = true; until.min = dateKey(today);
  until.value = dateKey(addDays(today, (lastDay - today.getDay() + 7) % 7));
  const areaLabel = el("label", null, "Kopieer de tekst van die pagina, of typ één product per regel"), untilLabel = el("label", null, "Geldig tot en met");
  areaLabel.append(area); untilLabel.append(until);
  status.setAttribute("role", "status");
  form.onsubmit = event => {
    event.preventDefault();
    const count = pasteOffers(id, area.value, until.value);
    if (!count) { status.textContent = "Geen producten herkend die in recepten voorkomen."; return; }
    renderWeek(); $("weekmenu").querySelector("h1").focus({preventScroll:true});
  };
  form.append(link, areaLabel, untilLabel, submit, status);
  details.append(el("summary", null, "Aanbiedingen plakken"), form);
  return details;
}

function openPicker(key, name) {
  pickDate = key;
  $("pick-title").textContent = name;
  $("pick-query").value = "";
  renderPicker();
  $("pick-dialog").showModal();
}
function renderPicker() {
  const terms = normalize($("pick-query").value).trim().split(/\s+/).filter(Boolean), onlyOffers = $("pick-offers").checked, available = weekOffers();
  const matches = recipes.map(recipe => ({recipe, found:recipeOffers(recipe, available)}))
    .filter(({recipe, found}) => (!onlyOffers || found.size) && terms.every(term => recipe.searchText.includes(term)))
    .sort((a, b) => b.found.size - a.found.size);
  $("pick-results").replaceChildren(...matches.map(({recipe, found}) => {
    const li = el("li"), button = el("button"), art = recipeArt(recipe), text = el("span", null, recipe.title);
    button.type = "button"; art.svg.style.background = art.color;
    if (found.size) text.append(el("small", null, "Aanbieding: " + offerSummary(found)));
    button.append(art.svg, text); li.append(button);
    button.onclick = () => { addDish(pickDate, recipe.id); $("pick-dialog").close(); renderWeek(); focusDay(pickDate); };
    return li;
  }));
  if (!matches.length) $("pick-results").append(el("li", "empty", "Geen recepten gevonden."));
}
