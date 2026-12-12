// Verbindet Inhalte, Stand und Ansicht mit Klicks, Zurück-Taste und Speicher.
import { START, weiter, zurueck, oeffneTour, springe, setzeModus, antworte } from './stand.js';
import { ansicht } from './ansicht.js';
import { lade, merke, raeumeAuf, pruefe } from './speicher.js';

const $ = s => document.querySelector(s);
const speicher = (() => { try { return window.localStorage; } catch { return null; } })();

const SPERRE = 350; // Millisekunden

let inhalt, stand = START, tiefe = 0, letzterSchritt = -SPERRE;

function zeichne() {
  const { inhalt: html, knopf } = ansicht(stand, inhalt, stand.phase === 'start' ? lade(speicher, inhalt) : null);
  $('#inhalt').innerHTML = html;
  $('#fuss').replaceChildren();
  if (knopf) {
    const b = document.createElement('button');
    b.id = 'weiter';
    b.textContent = knopf.text;
    $('#fuss').append(b);
  }
}

// Der aktuelle Ort steht nach jedem Schritt oben unter dem Kopf.
function ausrichten() {
  const jetzt = $('.jetzt'), liste = $('.strecke');
  let y = 0;
  if (jetzt) {
    y = jetzt.getBoundingClientRect().top + scrollY - $('.kopf').offsetHeight;
    // Am Ende der Tour ist die Seite sonst zu kurz, um den Ort ganz nach oben zu holen.
    const oben = liste.getBoundingClientRect().top + scrollY;
    liste.style.minHeight = `${Math.ceil(y + innerHeight - $('#fuss').offsetHeight - oben)}px`;
  }
  scrollTo(0, y);
  $('[data-fokus]')?.focus({ preventScroll: true });
}

function zeige(neu) {
  stand = neu;
  zeichne();
  ausrichten();
  letzterSchritt = performance.now();
}

// Gemerkt wird nur nach vorn. Wer zurückblättert, behält seinen Fortschritt.
function gehe(neu) {
  history.pushState({ stand: neu, tiefe: ++tiefe }, '');
  merke(speicher, neu);
  zeige(neu);
}

// Auswahl ohne neuen Schritt: Zurück soll sie nicht einzeln rückgängig machen.
function ersetze(neu, fokus) {
  stand = neu;
  history.replaceState({ stand, tiefe }, '');
  merke(speicher, stand);
  zeichne();
  $(fokus)?.focus({ preventScroll: true });
}

async function teile() {
  const url = `${location.origin}${location.pathname}?t=${stand.tour}`;
  const tour = inhalt.touren.find(t => t.id === stand.tour);
  if (navigator.share) {
    try { await navigator.share({ title: `funnyangle: ${tour.name}`, url }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  let text = url;
  try { await navigator.clipboard.writeText(url); text = 'Link kopiert.'; } catch { /* dann steht der Link zum Abschreiben da */ }
  const meldung = $('#meldung');
  if (meldung) meldung.textContent = text;
}

const tun = {
  tour: d => gehe(oeffneTour(inhalt, d.id)),
  fortsetzen: () => { const s = lade(speicher, inhalt); if (s) gehe(s); },
  modus: d => ersetze(setzeModus(stand, d.modus), `[data-modus="${d.modus}"]`),
  ort: d => gehe(springe(stand, Number(d.index))),
  antwort: d => ersetze(antworte(stand, Number(d.index)), '[data-ergebnis]'),
  zurueck: () => tiefe ? history.back() : ersetzeSchritt(zurueck(stand, inhalt)),
  start: () => gehe(START),
  teilen: teile
};

function ersetzeSchritt(neu) {
  history.replaceState({ stand: neu, tiefe }, '');
  zeige(neu);
}

document.addEventListener('click', e => {
  if (!inhalt) return;
  const b = e.target.closest('[data-tun]');
  const zurueckKachel = b?.dataset.tun === 'zurueck';
  // Der zweite Klick eines Doppeltipps trifft schon die nächste Ansicht und soll dort nichts auslösen.
  // Das iPhone zählt Tipps nicht mit, deshalb zusätzlich die kurze Sperre.
  if (!zurueckKachel && (e.detail > 1 || performance.now() - letzterSchritt < SPERRE)) return;
  if (e.target.closest('#weiter')) gehe(weiter(stand, inhalt));
  else if (b) tun[b.dataset.tun](b.dataset);
});

addEventListener('popstate', e => {
  if (!inhalt) return;
  tiefe = e.state?.tiefe ?? 0;
  zeige(pruefe(e.state?.stand, inhalt) ?? START);
});

async function starte() {
  try {
    const antwort = await fetch('data/touren.json');
    if (!antwort.ok) throw new Error(antwort.status);
    inhalt = await antwort.json();
  } catch {
    $('#inhalt').innerHTML = '<div class="hinweis"><p>Das hat nicht geklappt. Prüf Deine Verbindung.</p><button class="kachel karte" id="nochmal">Noch mal versuchen</button></div>';
    $('#nochmal').addEventListener('click', () => { $('#inhalt').innerHTML = '<p class="hinweis">Lädt …</p>'; starte(); });
    return;
  }
  raeumeAuf(speicher);
  const geteilt = new URLSearchParams(location.search).get('t');
  const alt = geteilt ? null : pruefe(history.state?.stand, inhalt);
  tiefe = alt ? history.state.tiefe : 0;
  const erster = alt ?? (geteilt ? oeffneTour(inhalt, geteilt) : START);
  history.replaceState({ stand: erster, tiefe }, '', location.pathname);
  zeige(erster);
}

history.scrollRestoration = 'manual';
starte();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
