// Alles, was sich die App merkt: Besuche, Sterne, gemerkte Orte, Stand je Tour, eigene Touren.
// Reine Funktionen, jede Änderung gibt ein neues Gedächtnis zurück. Ohne Speicher läuft die App trotzdem.
const SCHLUESSEL = 'fa_logbuch';
const VERSION = 1;
const VORIGER = 'fa_stand';
const ALT = ['fa_stations', 'fa_routes', 'fa_visited', 'fa_selected_tour', 'fa_saved_tours', 'fa_prefs'];
const MODI = ['fuss', 'rad'];
const PAUSE = 3 * 3600e3; // so lange zählt derselbe Ort nur einmal
const EIGEN = 'eigene-';
const NAME = 'Meine Tour';

export const LEER = Object.freeze({ besuche: [], sterne: {}, gemerkt: [], stand: {}, lauf: null, modus: {}, eigene: [], entwurf: null });

const hat = (objekt, name) => typeof name === 'string' && Object.hasOwn(objekt, name);
const ohne = (objekt, name) => Object.fromEntries(Object.entries(objekt).filter(([k]) => k !== name));
const einmal = liste => [...new Set(liste)];

function versuche(tu, sonst = null) {
  try { return tu(); } catch { return sonst; }
}

// Touren

export function touren(g, inhalt) {
  const eigene = g.eigene
    .map(t => ({ ...t, orte: t.orte.filter(o => hat(inhalt.orte, o)), gemessen: {}, eigen: true }))
    .filter(t => t.orte.length > 1);
  return [...inhalt.touren, ...eigene];
}

export const tourVon = (g, inhalt, id) => touren(g, inhalt).find(t => t.id === id);
export const modusVon = (g, tour) => g.modus[tour.id] ?? tour.modus;
export const setzeModus = (g, tour, modus) => ({ ...g, modus: { ...g.modus, [tour]: modus } });

export function standVon(g, inhalt, id) {
  const tour = tourVon(g, inhalt, id), stand = g.stand[id];
  return tour && stand && tour.orte[stand.index] ? stand : null;
}

export const geheZu = (g, tour, index) => ({ ...g, lauf: tour, stand: { ...g.stand, [tour]: { index, da: false } } });

export function kommeAn(g, tour, index, ort, zeit) {
  return besuche({ ...g, lauf: tour, stand: { ...g.stand, [tour]: { index, da: true } } }, ort, zeit);
}

export const beende = (g, tour) => ({ ...g, lauf: g.lauf === tour ? null : g.lauf, stand: ohne(g.stand, tour) });

// Besuche, Sterne, gemerkte Orte

export const besucheVon = (g, ort) => g.besuche.filter(b => b.ort === ort);

export const geradeHier = (g, ort, zeit) => besucheVon(g, ort).some(b => Math.abs(zeit - b.zeit) < PAUSE);

export function besuche(g, ort, zeit) {
  if (geradeHier(g, ort, zeit)) return g;
  return { ...g, besuche: [...g.besuche, { ort, zeit }].sort((a, b) => a.zeit - b.zeit) };
}

export function loescheBesuch(g, ort, zeit) {
  const neu = { ...g, besuche: g.besuche.filter(b => b.ort !== ort || b.zeit !== zeit) };
  return besucheVon(neu, ort).length ? neu : { ...neu, sterne: ohne(g.sterne, ort) };
}

const sternzahl = n => Number.isInteger(n) && n >= 1 && n <= 5;

// Nochmal derselbe Stern nimmt die Bewertung zurück.
export function bewerte(g, ort, n) {
  if (!sternzahl(n) || !besucheVon(g, ort).length) return g;
  return { ...g, sterne: g.sterne[ort] === n ? ohne(g.sterne, ort) : { ...g.sterne, [ort]: n } };
}

export function merkeOrt(g, ort) {
  return { ...g, gemerkt: g.gemerkt.includes(ort) ? g.gemerkt.filter(o => o !== ort) : [...g.gemerkt, ort] };
}

// Eigene Touren. Der Entwurf ist die Tour, an der gerade gebaut wird.

export const neuerEntwurf = orte => ({ id: null, name: '', orte: einmal(orte) });
export const entwurfAus = tour => ({ id: tour.id, name: tour.name, orte: [...tour.orte] });

export function imEntwurf(g, ort) {
  const { orte } = g.entwurf;
  return { ...g, entwurf: { ...g.entwurf, orte: orte.includes(ort) ? orte.filter(o => o !== ort) : [...orte, ort] } };
}

export function schiebe(g, ort, schritt) {
  const orte = [...g.entwurf.orte], von = orte.indexOf(ort), nach = von + schritt;
  if (von < 0 || !orte[nach]) return g;
  [orte[von], orte[nach]] = [orte[nach], orte[von]];
  return { ...g, entwurf: { ...g.entwurf, orte } };
}

function freierName(g) {
  const namen = g.eigene.map(t => t.name);
  let name = NAME;
  for (let n = 2; namen.includes(name); n++) name = `${NAME} ${n}`;
  return name;
}

export function speichereEntwurf(g, kennung) {
  const { entwurf } = g;
  if (!entwurf || entwurf.orte.length < 2) return g;
  const alt = g.eigene.find(t => t.id === entwurf.id);
  const tour = { id: alt?.id ?? EIGEN + kennung, name: entwurf.name.trim().slice(0, 40) || alt?.name || freierName(g), modus: 'fuss', orte: entwurf.orte };
  const neu = { ...g, entwurf: null, eigene: alt ? g.eigene.map(t => t === alt ? tour : t) : [...g.eigene, tour] };
  return alt && alt.orte.join() !== tour.orte.join() ? beende(neu, tour.id) : neu;
}

// Ein neu angefangener Entwurf geht dabei nicht verloren, er wird zur eigenen Tour.
export function wechsleEntwurf(g, neu, kennung) {
  const alt = g.entwurf, halten = alt && !alt.id && alt.orte.join() !== neu.orte.join();
  return { ...(halten ? speichereEntwurf(g, kennung) : g), entwurf: neu };
}

export function loescheTour(g, id) {
  return { ...beende(g, id), modus: ohne(g.modus, id), eigene: g.eigene.filter(t => t.id !== id) };
}

export const orteAusLink = (text, inhalt) => einmal(text.split(',')).filter(o => hat(inhalt.orte, o));

// Eine Seite aus dem Browser-Verlauf gilt nur, wenn es sie noch gibt. Sonst null.
export function pruefe(seite, g, inhalt) {
  const { sicht, tour: id, ort, index, aus } = seite ?? {};
  const tour = id === undefined ? null : tourVon(g, inhalt, id);
  if (['touren', 'karte', 'logbuch'].includes(sicht)) return seite;
  if (sicht === 'eigene') return g.entwurf ? seite : null;
  if (sicht === 'tour' || sicht === 'ziel') return tour ? seite : null;
  if (sicht === 'weg') return tour?.orte[index] ? seite : null;
  if (sicht !== 'ort' || !hat(inhalt.orte, ort)) return null;
  if (id !== undefined) return tour?.orte[index] === ort ? seite : null;
  return aus === undefined || tourVon(g, inhalt, aus)?.orte.includes(ort) ? seite : { sicht, ort };
}

// Laden und speichern

const objekt = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const liste = x => Array.isArray(x) ? x : [];
const texte = x => einmal(liste(x).filter(t => typeof t === 'string'));
const nur = (x, passt, form = w => w) => Object.fromEntries(Object.entries(objekt(x)).filter(([, w]) => passt(w)).map(([k, w]) => [k, form(w)]));

function saeubere(roh, inhalt) {
  const eigene = liste(roh.eigene)
    .filter(t => typeof t?.id === 'string' && t.id.startsWith(EIGEN) && typeof t.name === 'string')
    .map(t => ({ id: t.id, name: t.name, modus: 'fuss', orte: texte(t.orte) }));
  const e = roh.entwurf;
  const g = {
    besuche: liste(roh.besuche).filter(b => typeof b?.ort === 'string' && Number.isFinite(b.zeit)).map(({ ort, zeit }) => ({ ort, zeit })).sort((a, b) => a.zeit - b.zeit),
    sterne: nur(roh.sterne, sternzahl),
    gemerkt: texte(roh.gemerkt),
    stand: nur(roh.stand, s => Number.isInteger(s?.index) && s.index >= 0, s => ({ index: s.index, da: Boolean(s.da) })),
    lauf: null,
    modus: nur(roh.modus, m => MODI.includes(m)),
    eigene,
    entwurf: Array.isArray(e?.orte) ? { id: typeof e.id === 'string' ? e.id : null, name: typeof e.name === 'string' ? e.name : '', orte: texte(e.orte).filter(o => hat(inhalt.orte, o)) } : null
  };
  return standVon(g, inhalt, roh.lauf) ? { ...g, lauf: roh.lauf } : g;
}

// Der eine Stand, den die App vor dem Logbuch kannte.
function ausVorigem(speicher, inhalt) {
  const { v, stand } = JSON.parse(speicher.getItem(VORIGER));
  const tour = inhalt.touren.find(t => t.id === stand.tour);
  if (v !== 2 || !tour?.orte[stand.index]) return LEER;
  return saeubere({ stand: { [tour.id]: { index: stand.index, da: stand.phase !== 'weg' } }, lauf: tour.id, modus: { [tour.id]: stand.modus } }, inhalt);
}

export function lade(speicher, inhalt) {
  return versuche(() => {
    const roh = speicher.getItem(SCHLUESSEL);
    return roh === null ? ausVorigem(speicher, inhalt) : saeubere(objekt(JSON.parse(roh)), inhalt);
  }, LEER);
}

// Gibt zurück, ob es geklappt hat.
export function speichere(speicher, g) {
  return versuche(() => {
    speicher.setItem(SCHLUESSEL, JSON.stringify({ v: VERSION, ...g }));
    speicher.removeItem(VORIGER);
    return true;
  }, false);
}

// Reste der allerersten App.
export function raeumeAuf(speicher) {
  for (const k of ALT) versuche(() => speicher.removeItem(k));
}
