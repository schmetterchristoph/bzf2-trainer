# BZF II Trainer

Kostenlose Lernapp für das BZF II (Flugfunk): alle 261 amtlichen Theoriefragen mit Erklärungen, Prüfungssimulation und Funkübungen für Köln/Bonn (EDDK). Falsche Fragen kommen öfter, sichere seltener.

- **Android:** APK aus dem Ordner [apk](https://github.com/schmetterchristoph/bzf2-trainer/tree/main/apk) laden und installieren. Danach meldet die App neue Versionen auf der Startseite und übernimmt sie mit einem Tipp, ohne neue Installation.
- **iPhone und iPad:** https://schmetterchristoph.github.io/bzf2-trainer/ in Safari öffnen, „Teilen“, „Zum Home-Bildschirm“. Läuft danach auch ohne Internet und aktualisiert sich selbst.
- **PC:** dieselbe Adresse im Browser öffnen.

Der Lernstand bleibt auf dem Gerät. Nur Updates kommen von GitHub, die App schaut dafür beim Öffnen nach.

## Quellen
- Fragen und Antworten: [Bundesnetzagentur](https://www.bundesnetzagentur.de/), Prüfungsfragen BZF II, Stand 2024. Wortlaut übernommen, Reihenfolge gemischt. Inhalte der Bundesnetzagentur stehen laut [Impressum](https://www.bundesnetzagentur.de/DE/Service/Impressum/start.html), soweit nicht anders gekennzeichnet, unter [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/deed.de). Verbindlich ist nur der aktuelle Katalog der Bundesnetzagentur.
- Erklärungen, Funkübungen und Lageskizze: eigene Texte und Zeichnungen, nicht amtlich.
- Karten der DFS sind nur verlinkt: [AIP VFR](https://aip.dfs.de/basicVFR/).
- Schrift: Open Sans, SIL Open Font License, siehe `android/fonts/LICENSE`.

Privates Projekt, kein Angebot der Bundesnetzagentur oder der DFS. Nur zum Üben, nicht zur Flugvorbereitung.

## Android-App bauen
`android/build.sh` legt die APK nach `apk/`, das unterschriebene Inhaltspaket nach `inhalt/` und die Nummer in `version.json`, danach alles nach `main` übernehmen. Die Werkzeuge stehen oben im Skript.
