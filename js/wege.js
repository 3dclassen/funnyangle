// Entfernungen, Zeiten und Richtungen. Alles geschätzt, solange kein Weg gemessen ist.
const METER_PRO_GRAD = 111200;
const LAENGE = Math.cos(53.55 * Math.PI / 180);
const UMWEG = 1.3;
const NAH = 400;
const KMH = { fuss: 4.5, rad: 13 };
const ANSCHLIESSEN = 2;
const RICHTUNGEN = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];

export function weg(inhalt, tour, i, modus) {
  const von = tour.orte[i - 1], nach = tour.orte[i];
  const a = inhalt.orte[von], b = inhalt.orte[nach];
  const dy = (b.lat - a.lat) * METER_PRO_GRAD;
  const dx = (b.lng - a.lng) * METER_PRO_GRAD * LAENGE;
  const meter = tour.gemessen?.[`${von}>${nach}`] ?? Math.hypot(dx, dy) * UMWEG;
  const nah = meter < NAH;
  const rad = modus === 'rad' && !nah;
  const minuten = meter / 1000 / KMH[rad ? 'rad' : 'fuss'] * 60 + (rad ? ANSCHLIESSEN : 0);
  return {
    meter, nah,
    grad: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360,
    minuten: Math.max(1, Math.round(minuten))
  };
}

export function summe(inhalt, tour, modus) {
  let meter = 0, wegMinuten = 0, aufenthalt = 0;
  tour.orte.forEach((id, i) => {
    aufenthalt += inhalt.orte[id].minuten;
    if (!i) return;
    const w = weg(inhalt, tour, i, modus);
    meter += w.meter;
    wegMinuten += w.minuten;
  });
  return { meter, wegMinuten, minuten: Math.round((wegMinuten + aufenthalt) / 5) * 5 };
}

export const dauerText = minuten => `${Math.floor(minuten / 60)}:${String(minuten % 60).padStart(2, '0')}`;

export function entfernungText(meter) {
  const rund = Math.max(50, Math.round(meter / 50) * 50);
  return rund < 1000 ? `${rund} m` : `${(meter / 1000).toFixed(1).replace('.', ',')} km`;
}

export const himmelsrichtung = grad => RICHTUNGEN[Math.round(grad / 45) % 8];

export function kartenLink(ort, modus, nah) {
  const art = modus === 'rad' && !nah ? 'bicycling' : 'walking';
  return `https://www.google.com/maps/dir/?api=1&destination=${ort.lat},${ort.lng}&travelmode=${art}`;
}

// Form der Route als Punkte für die Tour-Kachel, Norden oben.
export function form(inhalt, tour, breite, hoehe, rand) {
  const punkte = tour.orte.map(id => [inhalt.orte[id].lng * LAENGE, inhalt.orte[id].lat]);
  const xs = punkte.map(p => p[0]), ys = punkte.map(p => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const mass = Math.min(
    (breite - 2 * rand) / (Math.max(...xs) - x0),
    (hoehe - 2 * rand) / (Math.max(...ys) - y0)
  );
  return punkte.map(([x, y]) => [rand + (x - x0) * mass, hoehe - rand - (y - y0) * mass]);
}
