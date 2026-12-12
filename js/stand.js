// Wo jemand gerade ist und was als Nächstes kommt. Reine Funktionen, jeder Schritt gibt einen neuen Stand zurück.
export const START = Object.freeze({ tour: null, modus: 'fuss', index: 0, phase: 'start', karte: 0, antwort: null });

export const tourVon = (stand, inhalt) => inhalt.touren.find(t => t.id === stand.tour);
export const ortVon = (stand, inhalt) => inhalt.orte[tourVon(stand, inhalt).orte[stand.index]];

const auf = (stand, phase, rest) => ({ ...stand, karte: 0, antwort: null, phase, ...rest });

export function oeffneTour(inhalt, id) {
  const tour = inhalt.touren.find(t => t.id === id);
  return tour ? { ...START, tour: id, modus: tour.modus, phase: 'vorschau' } : START;
}

export function weiter(stand, inhalt) {
  const { phase, index, karte } = stand;
  if (phase === 'start' || phase === 'ziel') return stand;
  if (phase === 'vorschau') return auf(stand, 'weg', { index: 0 });
  const ort = ortVon(stand, inhalt);
  if (phase === 'weg' && ort.geschichten.length) return auf(stand, 'geschichte');
  if (phase === 'geschichte' && karte + 1 < ort.geschichten.length) return auf(stand, 'geschichte', { karte: karte + 1 });
  if (phase !== 'frage' && ort.frage) return auf(stand, 'frage');
  if (index + 1 < tourVon(stand, inhalt).orte.length) return auf(stand, 'weg', { index: index + 1 });
  return auf(stand, 'ziel');
}

// Der letzte Schritt an einem Ort, bevor es weitergeht.
function schluss(stand, inhalt, nachFrage = false) {
  const ort = ortVon(stand, inhalt);
  if (ort.frage && !nachFrage) return auf(stand, 'frage');
  if (ort.geschichten.length) return auf(stand, 'geschichte', { karte: ort.geschichten.length - 1 });
  return auf(stand, 'weg');
}

export function zurueck(stand, inhalt) {
  const { phase, index, karte } = stand;
  if (phase === 'start' || phase === 'vorschau') return START;
  if (phase === 'ziel') return schluss(stand, inhalt);
  if (phase === 'frage') return schluss(stand, inhalt, true);
  if (phase === 'geschichte') return karte ? auf(stand, 'geschichte', { karte: karte - 1 }) : auf(stand, 'weg');
  return index ? schluss({ ...stand, index: index - 1 }, inhalt) : auf(stand, 'vorschau');
}

export const springe = (stand, index) => auf(stand, 'weg', { index });
export const setzeModus = (stand, modus) => ({ ...stand, modus });
export const antworte = (stand, i) => stand.antwort === null ? { ...stand, antwort: i } : stand;
