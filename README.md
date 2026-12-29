# Receptenboek

Een persoonlijk, doorzoekbaar kookboek met groene schematische receptenkaartjes. De site bevat een receptenoverzicht, filters, favorieten, receptenmatrix, kookmodus met afvinkbare ingrediënten en een printweergave.

## Recept toevoegen
Stuur alleen de URL van het recept naar ChatGPT met toegang tot de GitHub-repository `blokje/recipes`. De instructies in [AGENTS.md](AGENTS.md) leggen vast hoe de agent het recept controleert, omzet en commit. De knop **Recept toevoegen** op de site helpt met het kopiëren van de importopdracht. De site zelf heeft bewust geen GitHub-schrijfcredentials en importeert dus niet rechtstreeks; ChatGPT doet de import.

## Ontwikkelen
```sh
python3 tools/validate.py
node --check docs/app.js
python3 -m http.server 8000 --directory docs
```

Open http://localhost:8000. Alle recepten staan in `docs/recipes.json`. Zie AGENTS.md voor het schema. Geen database, framework of buildstap. Favorieten, voorkeur voor donker/licht en afgevinkte ingrediënten worden lokaal in de browser bewaard.

## Publiceren
In GitHub: **Settings → Pages**, kies **Deploy from a branch**, selecteer **main** en **/docs**. Daarna publiceert GitHub Pages na wijzigingen op main. De beoogde URL is https://blokje.github.io/recipes/.
