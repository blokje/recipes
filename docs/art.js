"use strict";
// Eenvoudige illustraties van hoofdingrediënten. Vaste, eigen SVG-code: hier komt nooit recepttekst in.
// Per item: [achtergrondkleur, zoekwoorden in de titel, tekening op een vlak van 100 x 100].
const LEAF = "#3f8a4b";
const ART = {
  nacho: ["#bfe0f5", /nacho|tortilla|taco|mexica/, `<path d="M8 74 34 22 58 78Z" fill="#f2a516"/><path d="M30 88 62 40 78 92Z" fill="#ffc533"/><g transform="rotate(28 68 38)"><ellipse cx="68" cy="38" rx="21" ry="28" fill="#2f6b3c"/><ellipse cx="68" cy="38" rx="16" ry="23" fill="#dbe88a"/><circle cx="68" cy="46" r="9.500" fill="#7a4526"/></g>`],
  taart: ["#f7b48f", /taart|cake|brownie|koek|chocola/, `<path d="M14 48h72v36q-36 10-72 0Z" fill="#5b3322"/><ellipse cx="50" cy="48" rx="36" ry="13" fill="#7a4a31"/><circle cx="36" cy="46" r="5" fill="#e8382f"/><circle cx="52" cy="41" r="5" fill="#ffd021"/><circle cx="66" cy="48" r="5" fill="#2c7be0"/><circle cx="50" cy="54" r="5" fill="#35a34a"/>`],
  peer: ["#ffc7d3", /\bpeer|peren|(stoof)?peertjes|appeltaart/, `<path d="M50 20q14 0 15 18 2 12 12 22 10 32-27 34-37-2-27-34 10-10 12-22 1-18 15-18Z" fill="#8e2546"/><path d="M50 22q0-12 8-16" stroke="#4a2b1a" stroke-width="4" fill="none"/><path d="M56 14q14-10 24 0-12 10-24 0Z" fill="${LEAF}"/>`],
  pasta: ["#f6c9b4", /ravioli|tortellini|pasta|lasagne|spaghetti|macaroni/, `<g fill="#ffd97a" stroke="#d99a2b" stroke-width="3" stroke-dasharray="5 3"><rect x="14" y="16" width="44" height="44" rx="5" transform="rotate(-12 36 38)"/><rect x="42" y="44" width="44" height="44" rx="5" transform="rotate(10 64 66)"/></g><circle cx="36" cy="38" r="11" fill="#f0b840"/><circle cx="64" cy="66" r="11" fill="#f0b840"/>`],
  vis: ["#ffd35c", /\bvis|zalm|kabeljauw|tonijn/, `<path d="M10 52q32-34 62 0-30 34-62 0Z" fill="#2f7f9e"/><path d="M66 52 92 32v40Z" fill="#24657f"/><circle cx="26" cy="48" r="4" fill="#fff"/><path d="M40 38q8 14 0 28" stroke="#bfe0f5" stroke-width="3" fill="none"/>`],
  kip: ["#bfe0f5", /\bkip|drumstick/, `<path d="M58 56 80 80" stroke="#fff8e6" stroke-width="11" stroke-linecap="round"/><circle cx="86" cy="79" r="7" fill="#fff8e6"/><circle cx="79" cy="87" r="7" fill="#fff8e6"/><path d="M16 38Q14 12 40 12q26 2 28 28 2 26-14 24-36-4-38-26Z" fill="#c4672c"/><path d="M27 34q2-12 14-12" stroke="#e79a5d" stroke-width="5" stroke-linecap="round" fill="none"/>`],
  linzen: ["#cfe39a", /linzen|bonen|kikkererwt/, `<path d="M10 50h80q-2 38-40 38T10 50Z" fill="#c4452f"/><ellipse cx="50" cy="50" rx="40" ry="13" fill="#6b4528"/><g fill="#b98246"><circle cx="30" cy="49" r="5"/><circle cx="44" cy="55" r="5"/><circle cx="50" cy="45" r="5"/><circle cx="66" cy="53" r="5"/></g><path d="M58 40q-2-22 20-26 2 22-20 26Z" fill="${LEAF}"/>`],
  stoof: ["#f7b48f", /hachee|stoof(?!pe)|goulash|curry|soep/, `<path d="M16 42h68v30q0 16-16 16H32q-16 0-16-16Z" fill="#23496b"/><path d="M6 50h12v10H6zM82 50h12v10H82z" fill="#23496b"/><rect x="12" y="32" width="76" height="11" rx="5" fill="#33658f"/><circle cx="50" cy="26" r="6" fill="#33658f"/>`],
  zoete: ["#d7cbf2", /zoete aardappel/, `<path d="M10 62q8-34 44-36 34 0 36 20-6 34-46 36-28 0-34-20Z" fill="#c75a34"/><ellipse cx="70" cy="46" rx="16" ry="14" transform="rotate(-20 70 46)" fill="#ffa04d"/><path d="M26 58l9-3M36 70l10-2M42 42l9-2" stroke="#97401f" stroke-width="3" stroke-linecap="round"/>`],
  rodekool: ["#cfe39a", /rodekool|winterpeen|wortel/, `<circle cx="42" cy="56" r="32" fill="#6e2a6b"/><path d="M42 26q-26 26 0 60M42 26q26 26 0 60M42 40v46" stroke="#c58ac0" stroke-width="4" fill="none"/><path d="M68 44q8-8 16 0L78 88Z" fill="#f0702a"/><path d="M76 42q-8-14 0-26 8 12 0 26Z" fill="${LEAF}"/>`],
  bloemkool: ["#ffd35c", /bloemkool|broccoli/, `<path d="M12 60q10 34 38 32 30 2 38-32-20 12-38 4-18 8-38-4Z" fill="${LEAF}"/><g fill="#fffdf2"><circle cx="32" cy="48" r="17"/><circle cx="52" cy="36" r="19"/><circle cx="70" cy="49" r="17"/><circle cx="50" cy="58" r="17"/></g>`],
  aardappel: ["#ffc7d3", /aardappel|krieltjes|friet/, `<ellipse cx="38" cy="42" rx="26" ry="20" transform="rotate(-18 38 42)" fill="#dba24a"/><ellipse cx="62" cy="68" rx="27" ry="20" transform="rotate(12 62 68)" fill="#edbd68"/><g fill="#a87428"><circle cx="30" cy="38" r="2.500"/><circle cx="44" cy="46" r="2.500"/><circle cx="54" cy="64" r="2.500"/><circle cx="70" cy="74" r="2.500"/><circle cx="72" cy="60" r="2.500"/></g>`],
  kapsalon: ["#ffd35c", /kapsalon/, `<g fill="#f4a62a"><path d="M24 20h9v40h-9zM40 12h9v48h-9zM57 18h9v42h-9z"/></g><g fill="#ffc95c"><path d="M32 28h9v32h-9zM49 26h9v34h-9zM66 30h9v30h-9z"/></g><path d="M12 54q8-14 18-4 8-12 20-2 10-12 20 2 12-8 18 4v8H12Z" fill="${LEAF}"/><path d="M10 58h80l-9 30H19Z" fill="#e4483b"/>`],
  ovenschotel: ["#bfe0f5", /ovenschotel/, `<path d="M4 50h92v11H4z" fill="#b8392f"/><path d="M12 50h76v24q0 12-12 12H24q-12 0-12-12Z" fill="#e4483b"/><path d="M14 50q6-20 22-14 14-16 28-2 18-4 22 16Z" fill="#ffc95c"/><g fill="${LEAF}"><circle cx="34" cy="43" r="4"/><circle cx="66" cy="42" r="4"/></g><circle cx="50" cy="39" r="5" fill="#b8392f"/>`],
  pan: ["#bfe0f5", null, `<circle cx="40" cy="58" r="32" fill="#2b3338"/><circle cx="40" cy="58" r="24" fill="#434e55"/><path d="M62 36 90 10" stroke="#2b3338" stroke-width="10" stroke-linecap="round"/><path d="M26 60q-2-14 14-16 18 0 17 14-2 14-16 14-14 0-15-12Z" fill="#fff"/><circle cx="41" cy="58" r="7" fill="#ffc533"/>`]
};
// Het woord dat het eerst in de titel staat bepaalt de tekening; zonder treffer de koekenpan.
function recipeArt(recipe) {
  const title = recipe.title.toLowerCase();
  const found = Object.values(ART).filter(([, words]) => words)
    .map(art => [title.search(art[1]), art]).filter(([at]) => at >= 0)
    .sort((a, b) => a[0] - b[0])[0]?.[1] ?? ART.pan;
  const svg = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${found[2]}</svg>`, "image/svg+xml").documentElement;
  svg.setAttribute("class", "art");
  svg.setAttribute("aria-hidden", "true");
  return {color: found[0], svg: document.importNode(svg, true)};
}
