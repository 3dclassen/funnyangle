# funnyangle

Touren durch Hamburg zum Selberlaufen. Tour aussuchen, loslaufen, an jedem Ort eine kurze Geschichte lesen.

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

Orte, Geschichten und Touren stehen in `data/touren.json`. Schrift: Instrument Sans, Lizenz in `fonts/OFL.txt`.
