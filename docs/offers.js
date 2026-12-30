"use strict";
/* Aanbiedingen koppelen aan recepten. De winkels weren geautomatiseerd ophalen, dus de gebruiker
   plakt de aanbiedingen zelf. Ze blijven lokaal in de browser. */
const STORES = {
  ah: {name:"Albert Heijn", url:"https://www.ah.nl/bonus", lastDay:0},
  jumbo: {name:"Jumbo", url:"https://www.jumbo.com/aanbiedingen/nu", lastDay:0},
  lidl: {name:"Lidl", url:"https://www.lidl.nl/c/aanbiedingen/a10008785", lastDay:0}
};
// Producten die in recepten voorkomen: [naam, herkenning in ingrediënt en aanbieding].
const OFFER_PRODUCTS = [
  ["kipdijfilet", /kip(pen)?dij\w*/], ["drumsticks", /(kip)?drumsticks?/], ["kip", /\bkip(filet|haasjes?|reepjes|blokjes)?\b/],
  ["vegetarisch gehakt", /(veg[ae]\w*|plantaardig) gehakt/], ["gehakt", /(?<!(veg[ae]\w*|plantaardig) )(\brunder|\bkip)?gehakt(?!bal)/],
  ["gehaktballetjes", /gehaktbal\w*/], ["riblappen", /ribla\w*/], ["braadworst", /braadworst\w*/], ["vissticks", /vissticks?/],
  ["zalm", /zalm(filet)?/], ["garnalen", /garnalen/], ["krieltjes", /krieltjes|\baardappeltjes/],
  ["aardappelen", /(?<!zoete )\baardappel(en|s)?\b/], ["zoete aardappel", /zoete aardappel\w*/],
  ["bloemkool", /bloemkool/], ["broccoli", /broccoli/], ["spinazie", /spinazie/], ["champignons", /champignons?|paddenstoelen/],
  ["courgette", /courgettes?/], ["paprika", /paprika('?s)?(?!poeder)\b/], ["tomaten", /tomaat(jes)?\b|tomaten\b|\bromaatjes/],
  ["tomatenblokjes", /tomatenblokjes/], ["komkommer", /komkommers?/], ["wortels", /\bwortel(s|en|tjes)?\b|\w*pe(e)?nen\b|\bwinterpeen|\bpeen/],
  ["prei", /\bprei(en)?\b/], ["uien", /\b(ui|uien)\b/], ["bosui", /\bbosui(en|tjes)?\b/], ["knoflook", /\bknoflook\b/],
  ["sperziebonen", /sperziebo\w*/], ["rodekool", /rode ?kool/], ["boerenkool", /boerenkool/], ["sla", /\b(ijsberg)?sla\b/],
  ["veldsla", /veldsla/], ["avocado", /avocado('?s)?/], ["limoen", /limoen(en)?\b/], ["citroen", /citroen(en)?\b/],
  ["sinaasappels", /sinaasappel(s|en)?\b/], ["stoofperen", /stoofpe\w*/], ["wokgroente", /wokgroenten?|roerbak(mix|groenten?)/],
  ["eieren", /\bei(eren)?\b/], ["geraspte kaas", /geraspte/], ["cheddar", /cheddar\w*/], ["feta", /\bfeta\b/], ["ricotta", /ricotta/],
  ["mozzarella", /mozzarella/], ["yoghurt", /yoghurt/], ["room", /(?<!zure )\b(slag|kook)?room\b/], ["zure room", /zure room/],
  ["boter", /\b(room)?boter\b/], ["kruidenboter", /kruidenboter/], ["melk", /\bmelk\b/], ["kokosmelk", /kokosmelk/], ["hummus", /hummus/],
  ["rijst", /\b(basmati|zilvervlies|pandan)?rijst\b/], ["noedels", /noedels/], ["ravioli", /ravioli/], ["tortellini", /tortellini/],
  ["pastasaus", /pastasaus/], ["passata", /passata/], ["kikkererwten", /kikkererwten/], ["linzen", /linzen/],
  ["kidneybonen", /kidneybonen/], ["bruine bonen", /bruine bonen/], ["tortillachips", /tortillachips/], ["naan", /naans?\b/],
  ["hamburgerbroodjes", /hamburgerbro\w*/], ["augurken", /augurk(en)?\b/]
];
// Blijft een van deze woorden over naast de productnaam, dan is het een ander product: tomatensoep, kip knaks.
const PROCESSED = /saus|soep|chips|snack|salade|pizza|drink|sap\b|kroket|knak|spread|cracker|stengel|taart|koek|burger|schotel|maaltijd|pakket|gerookt|thee|smaak|mayonaise|popcorn|chocola|\breep\b|gemalen/;
// Afdelingskoppen op de winkelpagina's, zoals "Zuivel, eieren" en "Aardappelen, groente en fruit".
const SECTION = /^(aardappelen|groente|zuivel|pasta|wereldkeukens?), /i;
function productsIn(text) {
  const name = normalize(text).replace(/\(.*?\)/g, "");
  return OFFER_PRODUCTS.filter(([, words]) => words.test(name) && !PROCESSED.test(name.replace(words, ""))).map(([product]) => product);
}

/** Bewaart de geplakte regels waarin een bekend product staat en geeft het aantal terug. */
function pasteOffers(id, text, until) {
  const titles = [...new Set(text.split("\n").map(line => line.trim().replace(/\s+/g, " ").replace(/ voor [\d.,]+ EUR$/, "")))]
    .filter(line => line.length <= 120 && !SECTION.test(line) && productsIn(line).length);
  if (titles.length) save("recipes-offers", {...read("recipes-offers", {}), [id]:{from:dateKey(new Date()), until, titles}});
  return titles.length;
}
const offersBetween = (first, last) => Object.entries(read("recipes-offers", {}))
  .filter(([id, offers]) => STORES[id] && Array.isArray(offers?.titles) && offers.from <= last && offers.until >= first)
  .flatMap(([id, {until, titles}]) => titles.map(title => ({store:STORES[id].name, title, until, products:productsIn(title)})));
/** Aanbiedingen die vandaag gelden voor één ingrediënt. */
function ingredientOffers(text) {
  const today = dateKey(new Date()), products = productsIn(text);
  return offersBetween(today, today).filter(offer => offer.products.some(p => products.includes(p)));
}
/** Aanbiedingen die bij een recept passen, als Map van product naar aanbiedingen. */
function recipeOffers(recipe, available) {
  const needed = new Set(recipe.ingredients.flatMap(productsIn)), found = new Map();
  for (const offer of available) for (const product of offer.products) if (needed.has(product)) found.set(product, [...found.get(product) ?? [], offer]);
  return found;
}
const offerSummary = found => [...found].map(([product, list]) => product + " (" + [...new Set(list.map(o => o.store))].join(", ") + ")").join(", ");
