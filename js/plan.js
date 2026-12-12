// Der schräge Stadtplan: wo ein Ort auf der Zeichnung liegt und welcher Ausschnitt zu sehen ist.
// Ein Ausschnitt ist [links, oben, breite, hoehe] in Einheiten der Zeichnung, eine Einheit sind 5 Meter.
export const BREITE = 1320, HOEHE = 1000;
const DREHUNG = -14 * Math.PI / 180;
const MITTE = { lat: 53.5515, lng: 9.966 };
const METER_PRO_GRAD = 111320;
const LAENGE = Math.cos(MITTE.lat * Math.PI / 180);
const ENG = 70, WEIT = 1200;

export function punkt({ lat, lng }) {
  const x = (lng - MITTE.lng) * METER_PRO_GRAD * LAENGE, y = (MITTE.lat - lat) * METER_PRO_GRAD;
  const c = Math.cos(DREHUNG), s = Math.sin(DREHUNG);
  return [(x * c - y * s + 3300) / 5, (x * s + y * c + 2500) / 5].map(n => Math.round(n * 10) / 10);
}

export const liegtDrauf = ([x, y]) => x >= 0 && x <= BREITE && y >= 0 && y <= HOEHE;

export const linie = punkte => 'M' + punkte.map(p => p.join(' ')).join('L');

// Kleinster Ausschnitt mit diesem Seitenverhältnis, der alle Punkte mit Rand zeigt.
export function ausschnitt(punkte, rand, verhaeltnis) {
  const xs = punkte.map(p => p[0]), ys = punkte.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let b = x1 - x0 + 2 * rand, h = y1 - y0 + 2 * rand;
  if (b / h > verhaeltnis) h = b / verhaeltnis; else b = h * verhaeltnis;
  return [(x0 + x1 - b) / 2, (y0 + y1 - h) / 2, b, h];
}

// Die Mitte bleibt immer auf der Zeichnung.
export function begrenze([x, y, b, h]) {
  const halt = (v, g, max) => Math.max(-g / 2, Math.min(max - g / 2, v));
  return [halt(x, b, BREITE), halt(y, h, HOEHE), b, h];
}

export const verschiebe = ([x, y, b, h], dx, dy) => begrenze([x - dx, y - dy, b, h]);

// faktor über 1 holt näher heran. px und py: Stelle im Bild von 0 bis 1, die stehen bleibt.
export function zoome([x, y, b, h], faktor, px = .5, py = .5) {
  const neu = Math.max(ENG, Math.min(WEIT, b / faktor)), hoch = h * neu / b;
  return begrenze([x + (b - neu) * px, y + (h - hoch) * py, neu, hoch]);
}

// Gleiche Breite und Mitte, aber passend zum Seitenverhältnis des Bildschirms.
export const passe = ([x, y, b, h], verhaeltnis) => [x, y + (h - b / verhaeltnis) / 2, b, b / verhaeltnis];

export const zentriere = ([, , b, h], [x, y], hoehe = .5) => begrenze([x - b / 2, y - h * hoehe, b, h]);
