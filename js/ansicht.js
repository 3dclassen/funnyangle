// Macht aus einem Stand das HTML der Seite. Kachel heißt antippbar, alles andere ist zum Lesen.
import { tourVon, ortVon } from './stand.js';
import { weg, summe, dauerText, entfernungText, himmelsrichtung, kartenLink, form } from './wege.js';

const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text).replace(/[&<>"']/g, z => ZEICHEN[z]);

const dauer = (inhalt, tour, modus) => `${dauerText(summe(inhalt, tour, modus).minuten)} Std.`;
const ungeprueft = ort => ort.geschichten.some(g => !g.geprueftAm);

function tourKachel(inhalt, tour) {
  const punkte = form(inhalt, tour, 139, 96, 8).map(p => p.map(n => n.toFixed(1)));
  return `<button class="kachel tour" data-tun="tour" data-id="${esc(tour.id)}">
    <svg viewBox="0 0 139 96" aria-hidden="true"><path d="M${punkte.join('L')}"/>${punkte.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</svg>
    <b>${esc(tour.name)}</b>
    <span class="klein">${dauer(inhalt, tour, tour.modus)} ${tour.modus === 'rad' ? 'per Rad' : 'zu Fuß'}</span>
  </button>`;
}

function start(inhalt, gemerkt) {
  const tour = gemerkt && tourVon(gemerkt, inhalt);
  return `<header class="auftakt">
    <svg viewBox="0 0 390 136" preserveAspectRatio="none" aria-hidden="true"><path d="M24 108 390 20"/></svg>
    <p class="marke">funnyangle</p>
    <h1 tabindex="-1" data-fokus>Hamburg, schräg betrachtet</h1>
    <p>Tipp auf eine Tour und lauf los.</p>
  </header>
  <div class="touren">
    ${tour ? `<button class="kachel blau fortsetzen" data-tun="fortsetzen"><b>Weiter mit ${esc(tour.name)}</b> <span class="klein">Ort ${gemerkt.index + 1} von ${tour.orte.length}</span></button>` : ''}
    ${inhalt.touren.map(t => tourKachel(inhalt, t)).join('')}
  </div>
  <p class="hinweis klein grau">Ein Hobbyprojekt, keine offizielle Stadtführung. Ich kann mich irren, und Du bist auf eigene Verantwortung unterwegs.</p>`;
}

function wahl(stand, inhalt, tour) {
  const kachel = (modus, name) => `<button class="kachel" data-tun="modus" data-modus="${modus}" aria-pressed="${stand.modus === modus}"><b>${name}</b> <span>${dauer(inhalt, tour, modus)}</span></button>`;
  return `<div class="wahl">
    <div class="paar">${kachel('fuss', 'Zu Fuß')} ${kachel('rad', 'Per Rad')}</div>
    <p class="klein grau">${entfernungText(summe(inhalt, tour, stand.modus).meter)} Weg. Pausen und Lesen sind eingerechnet.</p>
    <p class="klein grau">Geh in kleiner Runde und nimm Rücksicht, hier wohnen Leute.</p>
  </div>`;
}

function wegAnsicht(stand, inhalt, tour, ort) {
  const w = stand.index ? weg(inhalt, tour, stand.index, stand.modus) : null;
  const rad = stand.modus === 'rad';
  const strecke = w
    ? `<p class="entfernung">${entfernungText(w.meter)}</p>
       <p class="grau">Richtung ${himmelsrichtung(w.grad)}, etwa ${w.minuten} ${w.minuten === 1 ? 'Minute' : 'Minuten'} ${rad && !w.nah ? 'mit dem Rad' : 'zu Fuß'}.${rad && w.nah ? ' Lass das Rad stehen.' : ''}</p>`
    : '<p class="grau">Hier geht es los.</p>';
  return `${strecke}
    ${ort.geschichten.length || ort.frage ? '' : '<p class="pause">Zeit für eine Pause.</p>'}
    <a class="kachel karte" href="${esc(kartenLink(ort, stand.modus, Boolean(w?.nah)))}" target="_blank" rel="noopener">Weg in der Karten-App zeigen</a>`;
}

function geschichte(stand, ort) {
  const g = ort.geschichten[stand.karte];
  return `${ort.blick && !stand.karte ? `<p class="blick">${esc(ort.blick)}</p>` : ''}
    ${ort.bild ? `<div class="bild"><img src="${esc(ort.bild)}" alt="${esc(ort.name)}" width="1200" height="900"></div>` : ''}
    <h3>${esc(g.titel)}</h3>
    <p class="lesen">${esc(g.text)}</p>
    ${g.geprueftAm ? '' : '<p class="klein grau">Diese Geschichte ist noch ungeprüft.</p>'}`;
}

function frage(stand, ort) {
  const { text, antworten, richtig, danach } = ort.frage;
  const fertig = stand.antwort !== null;
  const art = i => !fertig ? '' : i === richtig ? ' blau' : i === stand.antwort ? ' falsch' : '';
  return `<h3>${esc(text)}</h3>
    <div class="antworten">${antworten.map((a, i) => `<button class="kachel${art(i)}" data-tun="antwort" data-index="${i}"${fertig ? ' disabled' : ''}>${esc(a)}${fertig && i === richtig ? ' <span class="nur-vorlesen">(richtige Antwort)</span>' : ''}</button>`).join('')}</div>
    ${fertig ? `<div tabindex="-1" data-ergebnis><p><b>${stand.antwort === richtig ? 'Stimmt.' : 'Knapp daneben.'}</b> ${esc(danach)}</p>${ungeprueft(ort) ? '<p class="klein grau">Auch das ist noch ungeprüft.</p>' : ''}</div>` : ''}`;
}

function ortAnsicht(stand, inhalt, tour) {
  const ort = ortVon(stand, inhalt);
  const innen = stand.phase === 'weg' ? wegAnsicht(stand, inhalt, tour, ort)
    : stand.phase === 'geschichte' ? geschichte(stand, ort) : frage(stand, ort);
  return `<li class="jetzt${stand.phase === 'weg' ? '' : ' da'}"><h2 tabindex="-1" data-fokus>${esc(ort.name)}</h2>${innen}</li>`;
}

const ziel = () => `<li class="jetzt da"><h2 tabindex="-1" data-fokus>Geschafft.</h2>
  <div class="paar gross"><button class="kachel" data-tun="teilen"><b>Tour teilen</b></button><button class="kachel" data-tun="start"><b>Andere Tour</b></button></div>
  <p id="meldung" role="status"></p></li>`;

function strecke(stand, inhalt) {
  const tour = tourVon(stand, inhalt);
  const unterwegs = ['weg', 'geschichte', 'frage'].includes(stand.phase);
  const amZiel = stand.phase === 'ziel';
  const orte = tour.orte.map((id, i) => {
    if (unterwegs && i === stand.index) return ortAnsicht(stand, inhalt, tour);
    const vorbei = amZiel || (unterwegs && i < stand.index);
    const rechts = vorbei ? '<span class="nur-vorlesen">liegt hinter Dir</span>'
      : i ? `<span class="klein grau">${entfernungText(weg(inhalt, tour, i, stand.modus).meter)}</span>` : '';
    return `<li${vorbei ? ' class="vorbei"' : ''}><button class="kachel ort" data-tun="ort" data-index="${i}"><b>${esc(inhalt.orte[id].name)}</b> ${rechts}</button></li>`;
  });
  return `<header class="kopf">
    <button class="kachel zurueck" data-tun="zurueck" aria-label="Zurück"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 2 5 10l8 8"/></svg></button>
    <h1 tabindex="-1"${stand.phase === 'vorschau' ? ' data-fokus' : ''}>${esc(tour.name)}</h1>
    <span class="klein grau">${unterwegs ? `${stand.index + 1} von ${tour.orte.length}` : ''}</span>
  </header>
  ${stand.phase === 'vorschau' ? wahl(stand, inhalt, tour) : ''}
  <ol class="strecke">${orte.join('')}${amZiel ? ziel() : '<li><p class="grau ende">Ziel</p></li>'}</ol>`;
}

function knopf(stand, inhalt) {
  const { phase, modus, index, karte } = stand;
  if (phase === 'start' || phase === 'ziel') return null;
  if (phase === 'vorschau') return { text: modus === 'rad' ? 'Losfahren' : 'Loslaufen' };
  const ort = ortVon(stand, inhalt);
  if (phase === 'weg' && (ort.geschichten.length || ort.frage)) return { text: 'Ich bin da' };
  if (phase === 'geschichte' && karte + 1 < ort.geschichten.length) return { text: 'Weiterlesen' };
  if (phase === 'geschichte' && ort.frage) return { text: 'Eine Frage noch' };
  const naechster = tourVon(stand, inhalt).orte[index + 1];
  return { text: naechster ? `Weiter zu: ${inhalt.orte[naechster].name}` : 'Zum Ziel' };
}

export function ansicht(stand, inhalt, gemerkt) {
  return {
    inhalt: stand.phase === 'start' ? start(inhalt, gemerkt) : strecke(stand, inhalt),
    knopf: knopf(stand, inhalt)
  };
}
