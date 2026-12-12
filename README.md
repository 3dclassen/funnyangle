# funnyangle

Touren durch Hamburg zum Selberlaufen. Tour aussuchen oder selbst zusammenstellen, loslaufen, an jedem Ort eine kurze Geschichte lesen. Karte aller Orte, Logbuch der Besuche und Sterne liegen auf dem eigenen Gerät.

https://3dclassen.github.io/funnyangle/

Ein Hobbyprojekt, keine offizielle Stadtführung. Die Geschichten werden gerade geprüft und überarbeitet.

## Lokal starten

```
python -m http.server 8940
```

Dann http://127.0.0.1:8940/ öffnen. Es gibt nichts zu installieren und nichts zu bauen.

## Testen

```
npm test
```

Nach jeder Änderung nennt der Test eine neue Versionsnummer. Sie gehört in `sw.js`, sonst sehen Handys weiter den alten Stand.

Orte, Geschichten und Touren stehen in `data/touren.json`. Der Stadtplan in `data/stadtplan.svg` ist aus Daten von OpenStreetMap gezeichnet (© OpenStreetMap-Mitwirkende, ODbL), siehe `scripts/stadtplan.mjs`. Schrift: Instrument Sans, Lizenz in `fonts/OFL.txt`.
