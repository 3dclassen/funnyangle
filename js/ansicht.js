// Macht aus Seite und Gedächtnis das HTML. Kachel heißt antippbar, alles andere ist zum Lesen.
import { weg, summe, dauerText, entfernungText as entfernung, himmelsrichtung, kartenLink } from './wege.js';
import { touren, tourVon, modusVon, standVon, besucheVon, geradeHier } from './gedaechtnis.js';
import { punkt, linie, ausschnitt } from './plan.js';

const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text).replace(/[&<>"']/g, z => ZEICHEN[z]);

const BILDER = {
  touren: '<circle cx="5" cy="18" r="3"/><circle cx="18" cy="5" r="3"/><path d="M7 16 16 7"/>',
  karte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  logbuch: '<path d="M5 3h14v18H5zM9 3v18M12 8h4"/>',
  zu: '<path d="M5 5l14 14M19 5 5 19"/>',
  zurueck: '<path d="M15 3 7 12l8 9"/>',
  hoch: '<path d="M4 16l8-8 8 8"/>',
  runter: '<path d="M4 8l8 8 8-8"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  minus: '<path d="M4 12h16"/>',
  standort: '<circle cx="12" cy="12" r="6"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>'
};
const zeichen = name => `<svg class="zeichen" viewBox="0 0 24 24" aria-hidden="true">${BILDER[name]}</svg>`;
const STERN = '<path d="M12 2.2l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.5-6.2 3.5 1.4-7L2 9.5l7-.8z"/>';

const knopfZu = (tun, wert, innen, klasse = 'kachel', mehr = '') => `<button class="${klasse}" data-tun="${tun}" data-wert="${esc(wert)}" ${mehr}>${innen}</button>`;
const kachel = (tun, wert, innen, mehr) => knopfZu(tun, wert, innen, 'kachel', mehr);
const eckig = (tun, wert, bild, name, mehr = '') => knopfZu(tun, wert, zeichen(bild), 'eckig', `aria-label="${esc(name)}" ${mehr}`);
const entfernungText = meter => entfernung(meter).replace(' ', '\u00a0');
const gedrueckt = an => `aria-pressed="${Boolean(an)}"`;
const anzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const mal = n => n === 1 ? 'Einmal' : `${n} Mal`;

// Löschen fragt an Ort und Stelle nach.
function loeschen(z, tun, wert, text, ja) {
  const schluessel = `${tun}|${wert}`;
  if (z.sicher !== schluessel) return kachel('sicher', schluessel, text);
  return `<div class="paar">${kachel(tun, wert, `<b>${ja}</b>`, 'data-sicher')}${kachel('sicher', '', 'Behalten')}</div>`;
}

const kopf = (name, rechts = '') => `<header class="kopf">${eckig('zurueck', '', 'zurueck', 'Zurück')}<p class="wo">${name}</p>${rechts}</header>`;

// Tage und Zeiten

const mitternacht = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export function tagText(zeit, jetzt) {
  const d = new Date(zeit), heute = new Date(jetzt);
  const tage = Math.round((mitternacht(heute) - mitternacht(d)) / 864e5);
  if (tage === 0) return 'Heute';
  if (tage === 1) return 'Gestern';
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(d.getFullYear() === heute.getFullYear() ? {} : { year: 'numeric' }) });
}
const uhrText = zeit => new Date(zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
function zuletzt(zeit, jetzt) {
  const t = tagText(zeit, jetzt);
  return /^\d/.test(t) ? `am ${t}` : t.toLowerCase();
}

// Stadtplan

const bildschirm = ([, , b], pixel, breite = 390) => b / breite * pixel;
const kreis = ([x, y], r, klasse) => `<circle class="${klasse}" cx="${x}" cy="${y}" r="${r.toFixed(2)}" stroke-width="${(r * .4).toFixed(2)}"/>`;
const strich = (punkte, dicke, klasse = '') => `<path class="route ${klasse}" d="${linie(punkte)}" stroke-width="${dicke.toFixed(2)}"/>`;
const stadtplan = (kasten, innen, klasse = '', mehr = 'aria-hidden="true"') => `<svg class="plan ${klasse}" viewBox="${kasten.map(n => +n.toFixed(2)).join(' ')}" preserveAspectRatio="xMidYMid slice" ${mehr}><use href="#stadt"/>${innen}</svg>`;

function tourPlan(z, tour, klasse = '') {
  const punkte = tour.orte.map(o => punkt(z.inhalt.orte[o]));
  const k = ausschnitt(punkte, 50, 1.85);
  return stadtplan(k, strich(punkte, bildschirm(k, 4)) + tour.orte.map((o, i) => kreis(punkte[i], bildschirm(k, 6), da(z, o) ? 'da' : 'offen')).join(''), klasse);
}

// Kleinteile

const da = (z, ort) => besucheVon(z.g, ort).length > 0;
const besucht = (z, tour) => tour.orte.filter(o => da(z, o)).length;
const stern = n => `<span class="wert"><svg class="stern" viewBox="0 0 24 24" aria-hidden="true">${STERN}</svg> <b>${n}</b><span class="nur-vorlesen"> von 5 Sternen</span></span>`;
const deinStern = (z, ort) => z.g.sterne[ort] ? stern(z.g.sterne[ort]) : '';
const art = modus => modus === 'rad' ? 'per Rad' : 'zu Fuß';
const dauer = (z, tour, modus) => `${dauerText(summe(z.inhalt, tour, modus).minuten)} Std.`;
const inKarte = (z, ort, modus, nah) => `<a class="kachel" href="${esc(kartenLink(z.inhalt.orte[ort], modus, nah))}" target="_blank" rel="noopener">Weg in der Karten-App zeigen</a>`;

function ortKachel(z, ort, { klein = '', rechts = deinStern(z, ort), aus = '' } = {}) {
  return knopfZu('ort', `${ort}|${aus}`, `<span><b>${esc(z.inhalt.orte[ort].name)}</b>${klein ? `<small>${klein}</small>` : ''}</span>${rechts}`, 'kachel ort');
}

// Seiten

function tourKachel(z, tour) {
  const n = besucht(z, tour), punkte = tour.orte.map(o => punkt(z.inhalt.orte[o]));
  const k = ausschnitt(punkte, 12, 84 / 76), modus = modusVon(z.g, tour);
  const rand = [k[0] - k[2] * .08, k[1] - k[3] * .08, k[2] * 1.16, k[3] * 1.16];
  return knopfZu('tour', tour.id, `<svg class="form" viewBox="${rand.map(v => v.toFixed(1)).join(' ')}" aria-hidden="true">${strich(punkte, bildschirm(rand, 3, 84))}${tour.orte.map((o, i) => kreis(punkte[i], bildschirm(rand, 4, 84), da(z, o) ? 'da' : 'offen')).join('')}</svg>
    <span><b>${esc(tour.name)}</b>
    <span class="klein">${dauer(z, tour, modus)} ${art(modus)}</span>
    <span class="teile" aria-hidden="true">${tour.orte.map(o => `<i${da(z, o) ? ' class="da"' : ''}></i>`).join('')}</span>
    <span class="klein grau">${n === tour.orte.length ? 'Alle Orte besucht' : n ? `${n} von ${tour.orte.length} Orten besucht` : anzahl(tour.orte.length, 'Ort', 'Orte')}</span></span>`, 'kachel tour');
}

const SEITEN = {
  touren(z) {
    const alle = touren(z.g, z.inhalt), feste = z.inhalt.touren;
    return `<header class="auftakt">${stadtplan([225, 0, 800, 780], feste.map(t => `<path class="route" pathLength="1" stroke-width="7" d="${linie(t.orte.map(o => punkt(z.inhalt.orte[o])))}"/>`).join(''), 'blau')}
      <h1 tabindex="-1" data-fokus>Hamburg, schräg betrachtet</h1></header>
    <div class="rand liste unten">
      ${alle.map(t => tourKachel(z, t)).join('')}
      ${kachel('baue', '', `<b>Eigene Tour zusammenstellen</b><br><span class="klein grau">Aus allen ${Object.keys(z.inhalt.orte).length} Orten, in Deiner Reihenfolge.</span>`)}
      <p class="hinweis">Ein Hobbyprojekt, keine offizielle Stadtführung. Ich kann mich irren, und Du bist auf eigene Verantwortung unterwegs.</p>
      <p class="hinweis">Stadtplan: © OpenStreetMap-Mitwirkende</p>
    </div>`;
  },

  tour(z, { tour: id }) {
    const tour = tourVon(z.g, z.inhalt, id), modus = modusVon(z.g, tour), stand = standVon(z.g, z.inhalt, id);
    const wahl = (m, name) => kachel('modus', `${id}|${m}`, `<b>${name}</b><span class="klein">${dauer(z, tour, m)}</span>`, gedrueckt(modus === m));
    const ort = (o, i) => {
      const b = besucheVon(z.g, o).at(-1), klein = b ? `Besucht: ${tagText(b.zeit, z.jetzt).replace(/^[HG]/, c => c.toLowerCase())}` : i ? `${entfernungText(weg(z.inhalt, tour, i, modus).meter)} weiter` : 'Start';
      return `<li${b ? ' class="da"' : ''}>${ortKachel(z, o, { klein, aus: id })}</li>`;
    };
    return `${kopf('Tour', tour.orte.length > 1 ? knopfZu('teilen', id, 'Teilen', 'text') : '')}
    ${tourPlan(z, tour)}
    <div class="rand"><h1 tabindex="-1" data-fokus>${esc(tour.name)}</h1>
      <p id="meldung" role="status"></p>
      <div class="paar">${wahl('fuss', 'Zu Fuß')}${wahl('rad', 'Per Rad')}</div>
      <p class="hinweis">${entfernungText(summe(z.inhalt, tour, modus).meter)} Weg. Pausen und Lesen sind eingerechnet.</p>
      <p class="hinweis">Geh in kleiner Runde und nimm Rücksicht, hier wohnen Leute.</p></div>
    <ol class="strecke">${tour.orte.map(ort).join('')}</ol>
    ${stand || tour.eigen ? `<div class="rand liste unten">
      ${stand ? kachel('vonvorn', id, 'Von vorn beginnen') + kachel('beende', id, 'Tour beenden') : ''}
      ${tour.eigen ? kachel('aendere', id, 'Tour ändern') + loeschen(z, 'loeschetour', id, 'Tour löschen', 'Wirklich löschen') : ''}</div>` : ''}`;
  },

  weg(z, { tour: id, index }) {
    const tour = tourVon(z.g, z.inhalt, id), ort = tour.orte[index], vorher = tour.orte[index - 1];
    const modus = modusVon(z.g, tour), rad = modus === 'rad', w = index ? weg(z.inhalt, tour, index, modus) : null;
    const hin = punkt(z.inhalt.orte[ort]), her = vorher && punkt(z.inhalt.orte[vorher]);
    const k = ausschnitt(her ? [her, hin] : [hin], 45, 1.85);
    const strecke = w
      ? `<p class="entfernung">${entfernungText(w.meter)}</p>
        <p>Richtung ${himmelsrichtung(w.grad)}, etwa ${anzahl(w.minuten, 'Minute', 'Minuten')} ${rad && !w.nah ? 'mit dem Rad' : 'zu Fuß'}.${rad && w.nah ? ' Lass das Rad stehen.' : ''}</p>`
      : '<p class="abstand">Hier geht es los.</p>';
    return `${kopf(esc(tour.name), knopfZu('tour', id, 'Alle Orte', 'text'))}
    ${stadtplan(k, (her ? strich([her, hin], bildschirm(k, 4)) + kreis(her, bildschirm(k, 6), 'da') : '') + kreis(hin, bildschirm(k, 11), 'offen'))}
    <div class="rand unten"><p class="grau">Ort ${index + 1} von ${tour.orte.length}</p><h1 tabindex="-1" data-fokus>${esc(z.inhalt.orte[ort].name)}</h1>
      ${strecke}
      <div class="liste abstand">${inKarte(z, ort, modus, Boolean(w?.nah))}${kachel('auslassen', `${id}|${index}`, 'Diesen Ort auslassen')}</div></div>`;
  },

  ort(z, { ort: id, tour: tourId, aus }) {
    const ort = z.inhalt.orte[id], besuche = besucheVon(z.g, id), [erste, ...weitere] = ort.geschichten;
    const gemerkt = z.g.gemerkt.includes(id), hier = geradeHier(z.g, id, z.jetzt);
    const ungeprueft = g => g.geprueftAm ? '' : '<p class="hinweis">Diese Geschichte ist noch ungeprüft.</p>';
    const teil = touren(z.g, z.inhalt).filter(t => t.orte.includes(id));
    return `${kopf(tourId ? esc(tourVon(z.g, z.inhalt, tourId).name) : 'Ort', tourId ? knopfZu('tour', tourId, 'Alle Orte', 'text') : knopfZu('merke', id, gemerkt ? 'Gemerkt' : 'Merken', 'text', gedrueckt(gemerkt)))}
    <div class="rand unten"><h1 tabindex="-1" data-fokus>${esc(ort.name)}</h1>
      ${besuche.length ? `<p class="klein grau">Du warst ${mal(besuche.length).toLowerCase().replace(' mal', ' Mal')} hier, zuletzt ${zuletzt(besuche.at(-1).zeit, z.jetzt)}.</p>` : ''}
      ${ort.blick ? `<p class="block"><b>${esc(ort.blick)}</b></p>` : ''}
      ${ort.bild ? `<div class="bild"><img src="${esc(ort.bild)}" alt="${esc(ort.name)}" width="1200" height="900"></div>` : ''}
      ${erste ? `<div class="block"><h2>${esc(erste.titel)}</h2><p class="lesen">${esc(erste.text)}</p>${ungeprueft(erste)}</div>
        ${weitere.map((g, i) => `<details data-klappe="${i}"${z.offen?.includes(i) ? ' open' : ''}><summary class="kachel"><b>${esc(g.titel)}</b>${zeichen('runter')}</summary><p class="lesen">${esc(g.text)}</p>${ungeprueft(g)}</details>`).join('')}
        ${z.vorlesen ? `<div class="luecke">${kachel('vorlesen', id, z.liest ? 'Vorlesen stoppen' : 'Vorlesen')}</div>` : ''}` : '<p class="block">Zeit für eine Pause.</p>'}
      ${ort.frage ? frage(z, id, ort) : ''}
      ${tourId && besuche.length ? '' : `<div class="block liste">${hier ? '<p>Dein Besuch steht im Logbuch.</p>' : kachel('hier', id, 'Ich bin gerade hier')}</div>`}
      ${sterne(z, id, besuche.length)}
      ${tourId ? '' : `<div class="block liste">${inKarte(z, id, 'fuss', false)}
        ${teil.map(t => t.id === aus ? kachel('abhier', `${t.id}|${t.orte.indexOf(id)}`, `<b>${esc(t.name)}</b> ab hier laufen`) : kachel('tour', t.id, `Teil der Tour <b>${esc(t.name)}</b>`)).join('')}</div>
        ${besuche.length ? `<div class="block"><h2>Deine Besuche</h2><div class="liste luecke">${[...besuche].reverse().map(b => `<div class="zeile"><p>${tagText(b.zeit, z.jetzt)}, ${uhrText(b.zeit)} Uhr</p>${loeschen(z, 'loeschebesuch', `${id}|${b.zeit}`, 'Löschen', 'Wirklich löschen')}</div>`).join('')}</div></div>` : ''}`}</div>`;
  },

  ziel(z, { tour: id }) {
    const tour = tourVon(z.g, z.inhalt, id);
    const beste = tour.orte.filter(o => z.g.sterne[o]).sort((a, b) => z.g.sterne[b] - z.g.sterne[a])[0];
    return `${kopf(esc(tour.name))}${tourPlan(z, tour, 'blau')}
    <div class="rand unten"><h1 tabindex="-1" data-fokus>Geschafft.</h1>
      <p class="abstand">${besucht(z, tour)} von ${tour.orte.length} Orten besucht, ${entfernungText(summe(z.inhalt, tour, modusVon(z.g, tour)).meter)} Weg.${beste ? ` Am besten fandest Du: ${esc(z.inhalt.orte[beste].name)}.` : ''}</p>
      <div class="paar gross">${kachel('teilen', id, '<b>Tour teilen</b>')}${kachel('gehe', 'logbuch', '<b>Zum Logbuch</b>')}${kachel('gehe', 'touren', '<b>Andere Tour</b>')}${kachel('tour', id, '<b>Alle Orte</b>')}</div>
      <p id="meldung" role="status"></p></div>`;
  },

  karte(z) {
    const { orte } = z.inhalt, passt = { alle: () => true, offen: o => !da(z, o), gemerkt: o => z.g.gemerkt.includes(o) }[z.filter];
    const ids = Object.keys(orte).filter(passt);
    const filter = `<div class="filter" role="group" aria-label="Orte filtern">${[['alle', 'Alle'], ['offen', 'Noch offen'], ['gemerkt', 'Gemerkt']].map(([f, name]) => knopfZu('filter', f, name, 'text', gedrueckt(z.filter === f))).join('')}${knopfZu('liste', '', z.liste ? 'Karte' : 'Liste', 'text')}</div>`;
    const leer = { offen: 'Du warst schon überall.', gemerkt: 'Noch nichts gemerkt. Tipp bei einem Ort auf „Merken“.' }[z.filter];
    const titel = { alle: 'Alle Orte', offen: 'Hier warst Du noch nicht', gemerkt: 'Gemerkte Orte' }[z.filter];
    if (z.liste) {
      ids.sort((a, b) => (z.g.sterne[b] ?? 0) - (z.g.sterne[a] ?? 0) || orte[a].name.localeCompare(orte[b].name, 'de'));
      const klein = o => { const n = besucheVon(z.g, o).length; return n ? `${mal(n)} besucht` : ''; };
      return `${filter}<div class="rand unten"><h1 tabindex="-1" data-fokus>${titel}</h1><div class="liste luecke">${ids.map(o => ortKachel(z, o, { klein: klein(o) })).join('') || `<p>${leer}</p>`}</div></div>`;
    }
    const r = bildschirm(z.kasten, 8), nah = z.kasten[2] < 330;
    const nadel = o => {
      const p = punkt(orte[o]), gewaehlt = o === z.wahl;
      return `<g class="nadel" data-tun="nadel" data-wert="${esc(o)}" role="button" tabindex="0" aria-label="${esc(orte[o].name)}${da(z, o) ? ', besucht' : ''}" ${gedrueckt(gewaehlt)}><circle class="flaeche" cx="${p[0]}" cy="${p[1]}" r="${r * 2.8}"/>${gewaehlt ? `<circle class="hof" cx="${p[0]}" cy="${p[1]}" r="${r * 2}"/>` : ''}${kreis(p, r, da(z, o) ? 'da' : 'offen')}${nah || gewaehlt ? `<text x="${p[0] + r * 2.4}" y="${p[1] + r * .7}" style="font-size:${r * 1.9}px;stroke-width:${r * .6}px">${esc(orte[o].name)}</text>` : ''}</g>`;
    };
    // Die gewählte Nadel liegt zuletzt und damit obenauf.
    const nadeln = [...ids.filter(o => o !== z.wahl), ...ids.filter(o => o === z.wahl)].map(nadel).join('');
    const ich = z.standort ? `<circle class="ich" cx="${z.standort[0]}" cy="${z.standort[1]}" r="${r}" stroke-width="${r * .5}"/>` : '';
    const gemerkt = z.g.gemerkt.includes(z.wahl);
    const daneben = z.wahl && ids.includes(z.wahl) ? ids.filter(o => o !== z.wahl && abstand(punkt(orte[o]), punkt(orte[z.wahl])) < r * 3.5) : [];
    const blatt = z.wahl && ids.includes(z.wahl) ? `<div class="blatt">${eckig('nadel', '', 'zu', 'Schließen')}<h2>${esc(orte[z.wahl].name)}</h2><p class="klein grau">${da(z, z.wahl) ? `${mal(besucheVon(z.g, z.wahl).length)} besucht` : 'Hier warst Du noch nicht.'} ${deinStern(z, z.wahl)}</p>
      <div class="paar">${kachel('ort', `${z.wahl}|`, '<b>Ansehen</b>')}${kachel('merke', z.wahl, `<b>${gemerkt ? 'Gemerkt' : 'Merken'}</b>`, gedrueckt(gemerkt))}${daneben.map(o => kachel('nadel', o, `<span class="klein">Gleich daneben</span><b>${esc(orte[o].name)}</b>`)).join('')}</div></div>` : '';
    return `<div id="karte"><h1 class="nur-vorlesen" tabindex="-1" data-fokus>Karte: ${titel}</h1>${stadtplan(z.kasten, nadeln + ich, '', 'role="group" aria-label="Stadtplan"')}${filter}
      <div class="werkzeug">${eckig('zoom', '1.5', 'plus', 'Näher heran')}${eckig('zoom', '0.667', 'minus', 'Weiter weg')}${eckig('standort', '', 'standort', 'Wo bin ich?')}</div>
      <div class="boden"><p id="meldung" role="status">${esc(z.meldung || (ids.length ? '' : leer))}</p><p class="quelle">© OpenStreetMap</p>${blatt}</div></div>`;
  },

  logbuch(z) {
    const { orte } = z.inhalt, ids = Object.keys(orte), bekannt = z.g.besuche.filter(b => Object.hasOwn(orte, b.ort));
    const tage = [];
    for (const b of [...bekannt].reverse()) {
      const tag = tagText(b.zeit, z.jetzt);
      if (tage.at(-1)?.tag !== tag) tage.push({ tag, besuche: [] });
      tage.at(-1).besuche.push(b);
    }
    const eintrag = b => {
      const alle = besucheVon(z.g, b.ort), n = alle.indexOf(b) + 1;
      return ortKachel(z, b.ort, { klein: `${uhrText(b.zeit)} Uhr${alle.length > 1 ? `, ${n}. Besuch` : ''}`, rechts: deinStern(z, b.ort) || '<span class="klein grau">Bewerten</span>' });
    };
    const gefuellt = ids.filter(o => da(z, o)).length;
    return `<div class="rand"><h1 class="zahl" tabindex="-1" data-fokus>${gefuellt} von ${ids.length}</h1><p>Orten hast Du besucht.</p></div>
    ${stadtplan([110, 184, 1160, 627], ids.map(o => kreis(punkt(orte[o]), da(z, o) ? 21 : 13, da(z, o) ? 'da' : 'offen')).join(''), 'blau')}
    <div class="rand unten">${tage.map(t => `<h2 class="tag">${t.tag}</h2><div class="liste">${t.besuche.map(eintrag).join('')}</div>`).join('') || '<p class="block">Hier steht, wann Du wo warst. Tipp an einem Ort auf „Ich bin da“, dann kommt er dazu.</p>'}
      ${z.g.gemerkt.some(o => orte[o]) ? `<h2 class="tag">Gemerkt</h2><div class="liste">${z.g.gemerkt.filter(o => Object.hasOwn(orte, o)).map(o => ortKachel(z, o)).join('')}</div>` : ''}
      <p class="hinweis block">${z.speichert ? 'Dein Logbuch liegt nur auf diesem Gerät.' : 'Dein Browser lässt das Speichern gerade nicht zu. Wenn Du die App schließt, ist das Logbuch weg.'}</p>
      ${bekannt.length || z.g.gemerkt.length || z.g.eigene.length ? `<div class="liste luecke">${loeschen(z, 'loeschealles', '', 'Alles löschen', z.g.eigene.length ? 'Alles löschen, auch eigene Touren' : 'Wirklich alles löschen')}</div>` : ''}</div>`;
  },

  eigene(z) {
    const { orte } = z.inhalt, { orte: gewaehlt, name, id } = z.g.entwurf, tour = { orte: gewaehlt, gemessen: {} };
    const rest = Object.keys(orte).filter(o => !gewaehlt.includes(o)).sort((a, b) => orte[a].name.localeCompare(orte[b].name, 'de'));
    const zeile = (o, i) => `<li><span class="kachel fest"><b>${i + 1}. ${esc(orte[o].name)}</b></span>${eckig('schiebe', `${o}|-1`, 'hoch', `${orte[o].name} nach oben`, i ? '' : 'disabled')}${eckig('schiebe', `${o}|1`, 'runter', `${orte[o].name} nach unten`, i + 1 < gewaehlt.length ? '' : 'disabled')}${eckig('waehle', o, 'zu', `${orte[o].name} entfernen`)}</li>`;
    return `${kopf(id ? 'Tour ändern' : 'Eigene Tour')}${gewaehlt.length ? tourPlan(z, tour) : ''}
    <div class="rand unten"><h1 tabindex="-1" data-fokus>${gewaehlt.length ? anzahl(gewaehlt.length, 'Ort', 'Orte') : 'Such Dir Orte aus'}${gewaehlt.length > 1 ? `, ${entfernungText(summe(z.inhalt, tour, 'fuss').meter)}` : ''}</h1>
      ${gewaehlt.length ? `<label for="name" class="klein grau">Name der Tour</label><input id="name" maxlength="40" autocomplete="off" placeholder="Meine Tour" value="${esc(name)}"><ol class="reihe">${gewaehlt.map(zeile).join('')}</ol>` : ''}
      <h2 class="tag">${gewaehlt.length ? 'Noch dazu?' : 'Mindestens zwei, dann geht es los.'}</h2>
      <div class="liste">${rest.map(o => knopfZu('waehle', o, `<b>${esc(orte[o].name)}</b>${deinStern(z, o)}`, 'kachel ort')).join('')}</div></div>`;
  }
};

function frage(z, id, ort) {
  const { text, antworten, richtig, danach } = ort.frage, antwort = z.antworten[id], fertig = antwort !== undefined;
  const klasse = i => !fertig ? 'kachel' : i === richtig ? 'kachel blau' : i === antwort ? 'kachel falsch' : 'kachel';
  return `<div class="block"><h2>${esc(text)}</h2>
    <div class="liste luecke">${antworten.map((a, i) => knopfZu('antwort', `${id}|${i}`, `${esc(a)}${fertig && i === richtig ? ' <span class="nur-vorlesen">(richtige Antwort)</span>' : ''}`, klasse(i), fertig ? 'disabled' : '')).join('')}</div>
    ${fertig ? `<div tabindex="-1" data-ergebnis><p class="luecke"><b>${antwort === richtig ? 'Stimmt.' : 'Knapp daneben.'}</b> ${esc(danach)}</p>${ort.geschichten.some(g => !g.geprueftAm) ? '<p class="hinweis">Auch das ist noch ungeprüft.</p>' : ''}</div>` : ''}</div>`;
}

const WORTE = ['Lohnt sich nicht.', 'Geht so.', 'Gut.', 'Sehr gut.', 'Unbedingt hingehen.'];
function sterne(z, id, besuche) {
  if (!besuche) return '<p class="hinweis">Sterne kannst Du vergeben, wenn Du hier warst.</p>';
  const n = z.g.sterne[id];
  return `<div class="block"><h2>${n ? 'Deine Sterne' : 'Wie war es hier?'}</h2>
    <div class="sterne">${[1, 2, 3, 4, 5].map(i => knopfZu('stern', `${id}|${i}`, `<svg viewBox="0 0 24 24" aria-hidden="true">${STERN}</svg>`, i <= n ? 'an' : '', `aria-label="${anzahl(i, 'Stern', 'Sterne')}" ${gedrueckt(i === n)}`)).join('')}</div>
    <p class="hinweis" role="status">${n ? WORTE[n - 1] : 'Ein Stern heißt: lohnt sich nicht. Fünf heißen: unbedingt hingehen.'}</p></div>`;
}

const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Die blaue Leiste: auf den Seiten einer Tour der nächste Schritt, sonst der Weg zurück in die laufende Tour.
function leiste(z, { sicht, tour: id, index }) {
  const { g, inhalt } = z, name = (tour, i) => inhalt.orte[tour.orte[i]].name;
  const tour = id && tourVon(g, inhalt, id);
  if (sicht === 'tour') {
    const stand = standVon(g, inhalt, id);
    return { tun: 'laufe', wert: id, text: stand ? `${stand.da ? 'Zurück zu' : 'Weiter zu'}: ${name(tour, stand.index)}` : modusVon(g, tour) === 'rad' ? 'Losfahren' : 'Loslaufen' };
  }
  if (sicht === 'weg') return { tun: 'da', wert: `${id}|${index}`, text: 'Ich bin da' };
  if (sicht === 'ort' && tour) return { tun: 'weiter', wert: `${id}|${index}`, text: tour.orte[index + 1] ? `Weiter zu: ${name(tour, index + 1)}` : 'Zum Ziel' };
  if (sicht === 'eigene' && g.entwurf.orte.length > 1) return { tun: 'speichere', wert: '', text: 'Tour speichern' };
  const stand = g.lauf && standVon(g, inhalt, g.lauf);
  if (!stand || sicht === 'eigene') return null;
  const lauf = tourVon(g, inhalt, g.lauf);
  return { tun: 'laufe', wert: g.lauf, text: `${stand.da ? 'Du bist hier' : 'Unterwegs'}: ${name(lauf, stand.index)}`, rechts: `Ort ${stand.index + 1} von ${lauf.orte.length}` };
}

const BEREICHE = [['touren', 'Touren'], ['karte', 'Karte'], ['logbuch', 'Logbuch']];

export function ansicht(seite, z) {
  const l = leiste(z, seite);
  return {
    inhalt: SEITEN[seite.sicht](z, seite),
    leiste: l ? knopfZu(l.tun, l.wert, `${esc(l.text)}${l.rechts ? `<span>${l.rechts}</span>` : ''}`, l.rechts ? 'lauf' : '', 'id="weiter"') : '',
    bereiche: BEREICHE.map(([id, name]) => knopfZu('gehe', id, zeichen(id) + name, '', z.bereich === id ? 'aria-current="page"' : '')).join('')
  };
}
