// Merkt sich auf dem Gerät, wo jemand in einer Tour steht. Ohne Speicher läuft die App trotzdem.
import { START, oeffneTour, setzeModus } from './stand.js';

const SCHLUESSEL = 'fa_stand';
const VERSION = 2;
const ALT = ['fa_stations', 'fa_routes', 'fa_visited', 'fa_selected_tour', 'fa_saved_tours', 'fa_prefs'];
const MODI = ['fuss', 'rad'];
const UNTERWEGS = ['weg', 'geschichte', 'frage'];

function versuche(tu) {
  try { return tu(); } catch { return null; }
}

function brauchbar(stand, inhalt) {
  const tour = inhalt.touren.find(t => t.id === stand?.tour);
  if (!tour || !UNTERWEGS.includes(stand.phase) || !MODI.includes(stand.modus)) return false;
  if (!Number.isInteger(stand.index) || !tour.orte[stand.index]) return false;
  const ort = inhalt.orte[tour.orte[stand.index]];
  if (stand.phase === 'geschichte' && !ort.geschichten[stand.karte]) return false;
  if (stand.phase === 'frage' && !ort.frage) return false;
  return stand.antwort === null || [0, 1, 2].includes(stand.antwort);
}

// Ein Stand aus Speicher oder Verlauf gilt nur, wenn er noch zu den Inhalten passt. Sonst null.
export function pruefe(stand, inhalt) {
  if (stand?.phase === 'start') return START;
  if (['vorschau', 'ziel'].includes(stand?.phase)) {
    const tour = inhalt.touren.find(t => t.id === stand.tour);
    if (!tour || !MODI.includes(stand.modus)) return null;
    const vorschau = setzeModus(oeffneTour(inhalt, tour.id), stand.modus);
    return stand.phase === 'vorschau' ? vorschau : { ...vorschau, phase: 'ziel', index: tour.orte.length - 1 };
  }
  return brauchbar(stand, inhalt) ? stand : null;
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
