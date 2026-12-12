// Verbindet Inhalte, Gedächtnis und Ansicht mit Klicks, Zurück-Taste und Gesten.
import * as G from './gedaechtnis.js';
import { ansicht } from './ansicht.js';
import { punkt, liegtDrauf, verschiebe, zoome, passe, zentriere } from './plan.js';
import { vorlesbar, liesVor, schweig } from './vorlesen.js';

const $ = s => document.querySelector(s);
const speicher = (() => { try { return window.localStorage; } catch { return null; } })();
const SPERRE = 350; // Millisekunden
const START = { sicht: 'touren' };
const BEREICH = { touren: 'touren', tour: 'touren', weg: 'touren', ziel: 'touren', eigene: 'touren', karte: 'karte', logbuch: 'logbuch' };

let inhalt, g = G.LEER, seite = START, tiefe = 0, letzterSchritt = -SPERRE;

// Was nur für den Moment gilt und nicht gespeichert wird.
const z = {
  filter: 'alle', liste: false, wahl: null, kasten: [395, 190, 420, 640], antworten: {}, standort: null, bereich: 'touren',
  sicher: '', meldung: '', offen: [], liest: false, vorlesen: vorlesbar, speichert: true
};

const zeige = teile => Object.assign($('#inhalt'), { innerHTML: teile.inhalt });

function zeichne() {
  Object.assign(z, { inhalt, g, jetzt: Date.now() });
  const karte = seite.sicht === 'karte' && !z.liste;
  document.body.classList.toggle('steht', karte);
  let teile = ansicht(seite, z);
  $('#leiste').innerHTML = teile.leiste;
  $('#bereiche').innerHTML = teile.bereiche;
  if (karte) {
    // Erst jetzt steht fest, wie viel Platz die Karte hat.
    const { clientWidth: b, clientHeight: h } = $('#inhalt');
    if (b && h) z.kasten = passe(z.kasten, b / h);
    teile = ansicht(seite, z);
  }
  zeige(teile);
  $('meta[name="theme-color"]').content = seite.sicht === 'touren' ? '#1f3dff' : '#ffffff';
}

// Zeichnet dieselbe Seite neu. Was im Fokus war, bleibt im Fokus.
function erneuere(fokus) {
  const aktiv = document.activeElement?.dataset ?? {}, oben = $('#inhalt').scrollTop;
  zeichne();
  $('#inhalt').scrollTop = oben;
  const gleich = [...document.querySelectorAll(`[data-tun="${aktiv.tun}"]`)].find(b => b.dataset.wert === aktiv.wert && !b.disabled);
  ((fokus && $(fokus)) ?? gleich ?? $('[data-fokus]'))?.focus({ preventScroll: true });
}

function oeffne(neu, oben = 0) {
  schweig();
  seite = neu;
  Object.assign(z, { sicher: '', meldung: '', standort: null, offen: [], liest: false, bereich: BEREICH[neu.sicht] ?? (neu.tour || neu.aus ? 'touren' : z.bereich) });
  zeichne();
  $('#inhalt').scrollTop = oben;
  $('[data-fokus]')?.focus({ preventScroll: true });
  letzterSchritt = performance.now();
}

const eintrag = () => ({ seite, tiefe, bereich: z.bereich });

// Merkt sich beim Weggehen, wie weit gelesen war.
function gehe(neu) {
  history.replaceState({ ...eintrag(), oben: $('#inhalt').scrollTop }, '');
  tiefe++;
  oeffne(neu);
  history.pushState(eintrag(), '');
}

function ersetze(neu) {
  oeffne(neu);
  history.replaceState(eintrag(), '');
}

function merke(neu) {
  g = neu;
  z.speichert = G.speichere(speicher, g);
}

function aendere(neu, fokus) {
  merke(neu);
  erneuere(fokus);
}

const kennung = () => Date.now().toString(36);
const teileWert = wert => { const [a, b] = wert.split('|'); return [a, Number(b)]; };
const imLauf = (tour, index) => ({ sicht: 'weg', tour, index });
const amOrt = (tour, index) => ({ sicht: 'ort', ort: G.tourVon(g, inhalt, tour).orte[index], tour, index });

function lauf(tour, index) {
  merke(G.geheZu(g, tour, index));
  gehe(imLauf(tour, index));
}

function naechster(tour, index) {
  if (G.tourVon(g, inhalt, tour).orte[index]) return lauf(tour, index);
  merke(G.beende(g, tour));
  gehe({ sicht: 'ziel', tour });
}

function melde(text) {
  z.meldung = text;
  const feld = $('#meldung');
  if (feld) feld.textContent = text;
}

async function teile(id) {
  const tour = G.tourVon(g, inhalt, id);
  const url = `${location.origin}${location.pathname}?${tour.eigen ? `o=${tour.orte.join(',')}` : `t=${id}`}`;
  if (navigator.share) {
    try { await navigator.share({ title: `funnyangle: ${tour.name}`, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  let text = url;
  try { await navigator.clipboard.writeText(url); text = 'Link kopiert.'; } catch { /* dann steht der Link zum Abschreiben da */ }
  melde(text);
}

// Der Standort wird einmal abgefragt, gezeigt und nicht gespeichert.
function sucheStandort() {
  if (!navigator.geolocation) return melde('Dein Browser kann den Standort nicht bestimmen.');
  melde('Standort wird gesucht …');
  const gefragt = letzterSchritt, vorbei = () => gefragt !== letzterSchritt; // inzwischen auf einer anderen Seite
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (vorbei()) return;
    const p = punkt({ lat: coords.latitude, lng: coords.longitude });
    z.standort = liegtDrauf(p) ? p : null;
    z.meldung = z.standort ? '' : 'Du bist außerhalb des Stadtplans.';
    if (z.liste) return;
    if (z.standort) z.kasten = zentriere(z.kasten, p);
    erneuere();
  }, fehler => vorbei() || melde(fehler.code === 1 ? 'Der Standort ist für diese Seite gesperrt. Du kannst ihn im Browser erlauben.' : 'Standort nicht gefunden. Versuch es draußen noch mal.'),
  { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}

function waehleNadel(ort) {
  z.wahl = ort || null;
  z.meldung = '';
  if (ort) {
    // Unten liegt gleich das Blatt. Was darunter oder am Rand verschwände, rückt in die Mitte.
    const p = punkt(inhalt.orte[ort]), [x, y, b, h] = z.kasten, rechts = (p[0] - x) / b, oben = (p[1] - y) / h;
    if (rechts < .1 || rechts > .6 || oben < .2 || oben > .5) z.kasten = zentriere(z.kasten, p, .35);
  }
  erneuere();
}

const tun = {
  gehe: w => seite.sicht === w ? $('#inhalt').scrollTo(0, 0) : gehe({ sicht: w }),
  zurueck: () => tiefe ? history.back() : ersetze(['weg', 'ort'].includes(seite.sicht) && (seite.tour || seite.aus) ? { sicht: 'tour', tour: seite.tour ?? seite.aus } : START),
  tour: w => gehe({ sicht: 'tour', tour: w }),
  ort: w => { const [ort, aus] = w.split('|'); gehe({ sicht: 'ort', ort, ...(aus ? { aus } : {}) }); },
  modus: w => { const [tour, modus] = w.split('|'); aendere(G.setzeModus(g, tour, modus)); },

  laufe: w => {
    const stand = G.standVon(g, inhalt, w);
    if (!stand) return lauf(w, 0);
    merke({ ...g, lauf: w });
    gehe(stand.da ? amOrt(w, stand.index) : imLauf(w, stand.index));
  },
  vonvorn: w => lauf(w, 0),
  abhier: w => lauf(...teileWert(w)),
  da: w => {
    const [tour, index] = teileWert(w), neu = amOrt(tour, index);
    merke(G.kommeAn(g, tour, index, neu.ort, Date.now()));
    gehe(neu);
  },
  weiter: w => { const [tour, index] = teileWert(w); naechster(tour, index + 1); },
  auslassen: w => { const [tour, index] = teileWert(w); naechster(tour, index + 1); },
  beende: w => aendere(G.beende(g, w)),

  hier: w => aendere(G.besuche(g, w, Date.now()), '.sterne button'),
  merke: w => aendere(G.merkeOrt(g, w)),
  stern: w => aendere(G.bewerte(g, ...teileWert(w))),
  antwort: w => { const [ort, i] = teileWert(w); z.antworten[ort] ??= i; erneuere('[data-ergebnis]'); },
  vorlesen: w => {
    if (z.liest) schweig();
    else liesVor(inhalt.orte[w].geschichten, () => { z.liest = false; erneuere(); });
    z.liest = !z.liest;
    erneuere();
  },

  filter: w => { Object.assign(z, { filter: w, wahl: null, meldung: '' }); erneuere(); },
  liste: () => { Object.assign(z, { liste: !z.liste, wahl: null, meldung: '' }); erneuere(); $('#inhalt').scrollTop = 0; },
  nadel: waehleNadel,
  zoom: w => { z.kasten = zoome(z.kasten, Number(w)); erneuere(); },
  standort: sucheStandort,

  baue: () => {
    if (!g.entwurf?.orte.length || g.entwurf.id) merke({ ...g, entwurf: G.neuerEntwurf(g.gemerkt.filter(o => inhalt.orte[o])) });
    gehe({ sicht: 'eigene' });
  },
  aendere: w => { merke(G.wechsleEntwurf(g, G.entwurfAus(G.tourVon(g, inhalt, w)), kennung())); gehe({ sicht: 'eigene' }); },
  waehle: w => aendere(G.imEntwurf(g, w)),
  schiebe: w => { const [ort, schritt] = teileWert(w); aendere(G.schiebe(g, ort, schritt)); },
  speichere: () => {
    const { id } = g.entwurf;
    merke(G.speichereEntwurf(g, kennung()));
    ersetze({ sicht: 'tour', tour: g.eigene.some(t => t.id === id) ? id : g.eigene.at(-1).id });
  },

  sicher: w => { z.sicher = w; letzterSchritt = performance.now(); erneuere(w ? '[data-sicher]' : null); },
  loeschebesuch: w => { const [ort, zeit] = teileWert(w); aendere(G.loescheBesuch(g, ort, zeit)); },
  loeschetour: w => { merke(G.loescheTour(g, w)); ersetze(START); },
  loeschealles: () => { z.antworten = {}; aendere(G.LEER); },
  teilen: teile
};

// Der zweite Klick eines Doppeltipps trifft schon die nächste Ansicht und soll dort nichts auslösen.
// Das iPhone zählt Tipps nicht mit, deshalb zusätzlich die kurze Sperre.
function gesperrt(e, name) {
  if (name === 'zurueck') return false;
  const her = performance.now() - letzterSchritt;
  return her < SPERRE || (e.detail > 1 && her < 2 * SPERRE);
}

function tippe(b) {
  const { tun: name, wert } = b.dataset;
  if (z.sicher && name !== 'sicher') z.sicher = '';
  tun[name](wert);
}

document.addEventListener('click', e => {
  const b = inhalt && e.target.closest('[data-tun]');
  if (!b || gezogen || gesperrt(e, b.dataset.tun)) return;
  if (b.tagName !== 'g' && document.activeElement !== b) b.focus({ preventScroll: true }); // Safari tut das nicht von allein
  tippe(b);
});

document.addEventListener('keydown', e => {
  if (e.target.id === 'name' && e.key === 'Enter') e.target.blur();
  const nadel = e.target.closest?.('.nadel');
  if (!nadel || !['Enter', ' '].includes(e.key)) return;
  e.preventDefault();
  tippe(nadel);
});

document.addEventListener('input', e => {
  if (e.target.id === 'name') merke({ ...g, entwurf: { ...g.entwurf, name: e.target.value } });
});

document.addEventListener('toggle', e => {
  const i = Number(e.target.dataset?.klappe);
  if (Number.isInteger(i)) z.offen = e.target.open ? [...new Set([...z.offen, i])] : z.offen.filter(o => o !== i);
}, true);

// Karte schieben und mit zwei Fingern zoomen

const finger = new Map();
let gezogen = false, gezoomt = false;

const planBild = () => $('#karte > .plan');
const zeigeAusschnitt = () => planBild()?.setAttribute('viewBox', z.kasten.join(' '));
const spanne = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
const mitte = liste => ({ x: liste.reduce((s, f) => s + f.x, 0) / liste.length, y: liste.reduce((s, f) => s + f.y, 0) / liste.length });

document.addEventListener('pointerdown', e => {
  if (!finger.size) gezogen = gezoomt = false;
  if (e.target.closest?.('#karte > .plan')) finger.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
});

document.addEventListener('pointermove', e => {
  const f = finger.get(e.pointerId), bild = f && planBild();
  if (!bild) return;
  if (e.pointerType === 'mouse' && !e.buttons) return finger.clear();
  if (!gezogen && finger.size < 2 && Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < 8) return;
  gezogen = true;
  const vorher = [...finger.values()].map(p => ({ ...p }));
  Object.assign(f, { x: e.clientX, y: e.clientY });
  const jetzt = [...finger.values()], rahmen = bild.getBoundingClientRect();
  const a = mitte(vorher), b = mitte(jetzt), mass = z.kasten[2] / rahmen.width;
  z.kasten = verschiebe(z.kasten, (b.x - a.x) * mass, (b.y - a.y) * mass);
  if (jetzt.length > 1 && spanne(vorher) > 0) {
    gezoomt = true;
    z.kasten = zoome(z.kasten, spanne(jetzt) / spanne(vorher), (b.x - rahmen.left) / rahmen.width, (b.y - rahmen.top) / rahmen.height);
  }
  zeigeAusschnitt();
});

function losgelassen(e) {
  if (!finger.delete(e.pointerId) || finger.size) return;
  if (gezoomt && planBild()) erneuere();
  setTimeout(() => { gezogen = false; }, 50);
}
document.addEventListener('pointerup', losgelassen);
document.addEventListener('pointercancel', losgelassen);

let radPause;
document.addEventListener('wheel', e => {
  const bild = e.target.closest?.('#karte > .plan');
  if (!bild) return;
  e.preventDefault();
  const r = bild.getBoundingClientRect();
  z.kasten = zoome(z.kasten, Math.exp(-e.deltaY / 400), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  zeigeAusschnitt();
  clearTimeout(radPause);
  radPause = setTimeout(() => { if (planBild()) erneuere(); }, 150);
}, { passive: false });

addEventListener('resize', () => { if (inhalt && planBild()) erneuere(); });

// Verlauf, zweites Fenster, Rückkehr in die App

addEventListener('popstate', e => {
  if (!inhalt) return;
  tiefe = e.state?.tiefe ?? 0;
  z.bereich = e.state?.bereich ?? 'touren';
  oeffne(G.pruefe(e.state?.seite, g, inhalt) ?? START, e.state?.oben ?? 0);
});

// Ein zweites Fenster kann inzwischen mehr wissen. Ohne das schriebe dieses hier alte Daten darüber.
function liesNeu() {
  const vorher = JSON.stringify(g);
  if (z.speichert) g = G.lade(speicher, inhalt);
  if (!G.pruefe(seite, g, inhalt)) ersetze(START);
  else if (seite.sicht !== 'eigene' || JSON.stringify(g) !== vorher) erneuere();
}

addEventListener('storage', e => {
  if (inhalt && (e.key === null || e.key === 'fa_logbuch')) liesNeu();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (z.liest) { schweig(); z.liest = false; } return; }
  z.standort = null;
  if (inhalt) liesNeu(); // auch „Heute“ kann inzwischen gestern sein
});

async function lies(pfad, als) {
  const antwort = await fetch(pfad);
  if (!antwort.ok) throw new Error(antwort.status);
  return antwort[als]();
}

async function starte() {
  let daten;
  try {
    daten = await lies('data/touren.json', 'json');
  } catch {
    $('#inhalt').innerHTML = '<div class="rand block"><p>Das hat nicht geklappt. Prüf Deine Verbindung.</p><div class="luecke"><button class="kachel" id="nochmal">Noch mal versuchen</button></div></div>';
    $('#nochmal').addEventListener('click', () => { $('#inhalt').innerHTML = '<p class="rand block">Lädt …</p>'; starte(); });
    return;
  }
  // Ohne Zeichnung bleiben Wege und Punkte, die App läuft weiter.
  lies('data/stadtplan.svg', 'text').then(svg => { $('#zeichnung').innerHTML = svg; }).catch(() => {});
  inhalt = daten;
  G.raeumeAuf(speicher);
  g = G.lade(speicher, inhalt);
  const link = new URLSearchParams(location.search), orte = G.orteAusLink(link.get('o') ?? '', inhalt);
  let erste = G.pruefe({ sicht: 'tour', tour: link.get('t') ?? '' }, g, inhalt);
  if (orte.length > 1) {
    merke(G.wechsleEntwurf(g, G.neuerEntwurf(orte), kennung()));
    erste = { sicht: 'eigene' };
  }
  const alt = erste ? null : history.state;
  tiefe = alt?.tiefe ?? 0;
  z.bereich = alt?.bereich ?? 'touren';
  oeffne(erste ?? G.pruefe(alt?.seite, g, inhalt) ?? START, alt?.oben ?? 0);
  history.replaceState(eintrag(), '', location.pathname);
}

history.scrollRestoration = 'manual';
starte();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
