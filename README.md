# Receptenboek

Een persoonlijk, doorzoekbaar kookboek met groene schematische receptenkaartjes. De site bevat een receptenoverzicht, filters, favorieten, receptenmatrix, kookmodus met afvinkbare ingrediënten en een printweergave.

## Boodschappenlijst
Tik bij een of meer recepten op **+ Boodschappen** en open **Boodschappen** bovenaan. Kies per gerecht het aantal personen; dezelfde ingrediënten worden opgeteld en je kunt ze afvinken. Is het aantal personen van een recept onbekend, dan kies je hoe vaak je het maakt. Losse stuks worden naar boven afgerond.

## Weekmenu
Open **Weekmenu** bovenaan en kies per dag een of meer gerechten, of laat **Vul lege dagen** een voorstel doen. **Zet op boodschappenlijst** neemt de gerechten vanaf vandaag over; staat een gerecht vaker in de week, dan tellen de porties mee.

Onderaan kun je aanbiedingen van Albert Heijn, Jumbo en Lidl plakken: open de pagina van de winkel, kopieer de tekst en plak die in het veld, of typ één product per regel. Herkende producten worden aan recepten gekoppeld, en recepten met een aanbieding staan bovenaan bij het kiezen. Op de boodschappenlijst staat per product welke winkel het vandaag in de aanbieding heeft. Automatisch ophalen kan niet, omdat deze winkels geautomatiseerde verzoeken weren. Controleer de aanbieding zelf in de winkel: de koppeling gaat op productnaam.

## Recept toevoegen
Stuur alleen de URL van het recept naar ChatGPT met toegang tot de GitHub-repository `blokje/recipes`. De instructies in [AGENTS.md](AGENTS.md) leggen vast hoe de agent het recept controleert, omzet en commit. De knop **Recept toevoegen** op de site helpt met het kopiëren van de importopdracht. De site zelf heeft bewust geen GitHub-schrijfcredentials en importeert dus niet rechtstreeks; ChatGPT doet de import.

## Ontwikkelen
```sh
python3 tools/build_index.py
python3 tools/validate.py
node --check docs/app.js
node --check docs/shopping.js
node --check docs/weekmenu.js
node --check docs/offers.js
python3 -m http.server 8000 --directory docs
```

Open http://localhost:8000. Elk recept heeft een eigen bestand in `docs/recipes/<id>.json`. De compacte zoekindex `docs/recipes/index.json` wordt gegenereerd met `python3 tools/build_index.py`. De app laadt de index en haalt een recept pas op wanneer je het opent. De boodschappenlijst rekent met de ingrediënten uit de index. Zie AGENTS.md voor het schema. Geen database, framework of buildstap. Favorieten, boodschappenlijst, weekmenu, geplakte aanbiedingen, voorkeur voor donker/licht en afgevinkte ingrediënten worden lokaal in de browser bewaard.

## Publiceren
In GitHub: **Settings → Pages**, kies **Deploy from a branch**, selecteer **main** en **/docs**. Daarna publiceert GitHub Pages na wijzigingen op main. De beoogde URL is https://blokje.github.io/recipes/.
