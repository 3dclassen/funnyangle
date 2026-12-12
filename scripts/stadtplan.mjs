// Zeichnet data/stadtplan.svg aus offenen Geodaten. Nur nötig, wenn der Plan größer oder neuer werden soll.
// 1. Auf https://overpass-turbo.eu diese Abfrage ausführen und als JSON speichern:
//    [out:json][timeout:90][bbox:53.530,9.900,53.578,10.030];
//    (way["natural"="water"];relation["natural"="water"];way["leisure"="park"];
//     way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"];);
//    out geom;
// 2. node scripts/stadtplan.mjs daten.json
// Daten: © OpenStreetMap-Mitwirkende, Lizenz ODbL.
import fs from 'node:fs';
import { punkt, BREITE, HOEHE } from '../js/plan.js';

const { elements } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const punkte = geometrie => geometrie.filter(Boolean).map(q => punkt({ lat: q.lat, lng: q.lon }));
const pfad = (p, zu) => 'M' + p.map(q => q.join(' ')).join('L') + (zu ? 'Z' : '');
const sichtbar = p => p.some(([x, y]) => x > -60 && x < BREITE + 60 && y > -60 && y < HOEHE + 60);

// Lässt Punkte weg, die weniger als e von der Linie abweichen.
function vereinfache(p, e) {
  if (p.length < 3) return p;
  const a = p[0], b = p.at(-1), l = abstand(a, b);
  let weit = 0, stelle = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const q = p[i];
    const s = l ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l : abstand(q, a);
    if (s > weit) [weit, stelle] = [s, i];
  }
  return weit > e ? [...vereinfache(p.slice(0, stelle + 1), e).slice(0, -1), ...vereinfache(p.slice(stelle), e)] : [a, b];
}

// Große Wasserflächen kommen in Stücken und müssen zu Ringen verbunden werden.
function ringe(stuecke) {
  const rest = [...stuecke], fertig = [], gleich = (a, b) => abstand(a, b) < .11;
  while (rest.length) {
    let ring = rest.shift(), weiter = true;
    while (weiter && !gleich(ring[0], ring.at(-1))) {
      weiter = false;
      for (let i = 0; i < rest.length; i++) {
        const s = rest[i];
        if (gleich(ring.at(-1), s[0])) ring = ring.concat(s.slice(1));
        else if (gleich(ring.at(-1), s.at(-1))) ring = ring.concat([...s].reverse().slice(1));
        else continue;
        rest.splice(i, 1);
        weiter = true;
        break;
      }
    }
    fertig.push(ring);
  }
  return fertig;
}

const flaeche = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2);

const bild = { park: '', wasser: '', klein: '', gross: '' };
for (const { type, tags, geometry, members } of elements) {
  if (tags.natural === 'water') {
    const teile = type === 'way' ? [punkte(geometry)] : ringe(members.filter(m => m.geometry).map(m => punkte(m.geometry)));
    for (const t of teile) if (sichtbar(t) && flaeche(t) > 18) bild.wasser += pfad(vereinfache(t, .5), true);
  } else if (tags.leisure === 'park' && type === 'way') {
    const p = punkte(geometry);
    if (sichtbar(p) && flaeche(p) > 60) bild.park += pfad(vereinfache(p, .8), true);
  } else if (tags.highway && !tags.tunnel) {
    const p = punkte(geometry);
    if (sichtbar(p)) bild[tags.highway === 'tertiary' ? 'klein' : 'gross'] += pfad(vereinfache(p, .5));
  }
}
const d = Object.entries(bild).map(([art, p]) => `<path class="plan-${art}" d="${p}"/>`).join('');
fs.writeFileSync(new URL('../data/stadtplan.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BREITE} ${HOEHE}"><g id="stadt">${d}</g></svg>\n`);
