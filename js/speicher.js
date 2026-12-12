// Merkt sich auf dem Gerät, wo jemand in einer Tour steht. Ohne Speicher läuft die App trotzdem.
const SCHLUESSEL = 'fa_stand';
const VERSION = 2;
const ALT = ['fa_stations', 'fa_routes', 'fa_visited', 'fa_selected_tour', 'fa_saved_tours', 'fa_prefs'];
const UNTERWEGS = ['weg', 'geschichte', 'frage'];

function versuche(tu) {
  try { return tu(); } catch { return null; }
}

function brauchbar(stand, inhalt) {
  const tour = inhalt.touren.find(t => t.id === stand?.tour);
  if (!tour || !UNTERWEGS.includes(stand.phase) || !['fuss', 'rad'].includes(stand.modus)) return false;
  if (!Number.isInteger(stand.index) || !tour.orte[stand.index]) return false;
  const ort = inhalt.orte[tour.orte[stand.index]];
  if (stand.phase === 'geschichte' && !ort.geschichten[stand.karte]) return false;
  if (stand.phase === 'frage' && !ort.frage) return false;
  return stand.antwort === null || [0, 1, 2].includes(stand.antwort);
}

export function lade(speicher, inhalt) {
  return versuche(() => {
    const { v, stand } = JSON.parse(speicher.getItem(SCHLUESSEL));
    return v === VERSION && brauchbar(stand, inhalt) ? stand : null;
  });
}

export function merke(speicher, stand) {
  versuche(() => {
    if (UNTERWEGS.includes(stand.phase)) speicher.setItem(SCHLUESSEL, JSON.stringify({ v: VERSION, stand }));
    else if (stand.phase === 'ziel') speicher.removeItem(SCHLUESSEL);
  });
}

// Reste der alten App.
export function raeumeAuf(speicher) {
  for (const k of ALT) versuche(() => speicher.removeItem(k));
}
