import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ansicht, esc, tagText } from '../js/ansicht.js';
import { saetze } from '../js/vorlesen.js';
import * as G from '../js/gedaechtnis.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const JETZT = new Date(2026, 11, 12, 15, 0).getTime(), STUNDE = 3600e3;
const grund = { inhalt, g: G.LEER, jetzt: JETZT, filter: 'alle', liste: false, wahl: null, kasten: [395, 190, 420, 640], antworten: {}, standort: null, bereich: 'touren', sicher: '', meldung: '', offen: [], liest: false, vorlesen: true, speichert: true };
const zeige = (seite, mehr = {}) => ansicht(typeof seite === 'string' ? { sicht: seite } : seite, { ...grund, ...mehr });
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1');
const anzahl = (html, s) => html.split(s).length - 1;
const weg = index => ({ sicht: 'weg', tour: 'hafenkante', index });
const ort = index => ({ sicht: 'ort', ort: inhalt.touren[0].orte[index], tour: 'hafenkante', index });
const war = (g, o, vor = 0) => G.besuche(g, o, JETZT - vor);

test('Start zeigt vier Touren mit Dauer, Baukasten und Hobby-Hinweis', () => {
  const a = zeige('touren');
  assert.equal(anzahl(a.inhalt, 'data-tun="tour"'), 4);
  assert.match(text(a.inhalt), /Hafenkante 2:10 Std\. zu Fuß/);
  assert.match(text(a.inhalt), /Große Runde 3:50 Std\. per Rad/);
  assert.match(text(a.inhalt), /Eigene Tour zusammenstellen/);
  assert.match(text(a.inhalt), /Ein Hobbyprojekt, keine offizielle Stadtführung\. Ich kann mich irren, und Du bist auf eigene Verantwortung unterwegs\./);
  assert.match(text(a.inhalt), /© OpenStreetMap-Mitwirkende/);
  assert.equal(a.leiste, '');
});

test('Fortschritt zählt besuchte Orte, auch aus anderen Touren', () => {
  const t = text(zeige('touren', { g: war(G.LEER, 'park-fiction') }).inhalt);
  assert.equal(anzahl(t, '1 von 6 Orten besucht'), 1);
  assert.equal(anzahl(t, '1 von 10 Orten besucht'), 1);
});

test('drei Bereiche sind auf jeder Seite da, der aktuelle ist markiert', () => {
  const g = { ...G.LEER, entwurf: G.neuerEntwurf(['pudel', 'fabrik']) };
  for (const s of ['touren', 'karte', 'logbuch', 'eigene', weg(1), ort(1), { sicht: 'tour', tour: 'schanze' }, { sicht: 'ziel', tour: 'schanze' }]) {
    const { bereiche } = zeige(s, { g });
    for (const b of ['Touren', 'Karte', 'Logbuch']) assert.ok(bereiche.includes(b));
    assert.equal(anzahl(bereiche, 'aria-current'), 1);
  }
});

test('laufende Tour steht überall außerhalb in der Leiste', () => {
  const unterwegs = G.geheZu(G.LEER, 'hafenkante', 2);
  for (const s of ['touren', 'karte', 'logbuch', { sicht: 'ort', ort: 'fabrik' }]) {
    assert.match(text(zeige(s, { g: unterwegs }).leiste), /Unterwegs: Hafenstraße Ort 3 von 6/);
  }
  assert.match(text(zeige('karte', { g: G.kommeAn(G.LEER, 'hafenkante', 2, 'hafenstrasse', JETZT) }).leiste), /Du bist hier: Hafenstraße/);
});

test('Leiste in der Tour führt Schritt für Schritt', () => {
  const tour = { sicht: 'tour', tour: 'hafenkante' }, l = (s, g) => text(zeige(s, { g: g ?? G.LEER }).leiste).trim();
  assert.equal(l(tour), 'Loslaufen');
  assert.equal(l(tour, G.setzeModus(G.LEER, 'hafenkante', 'rad')), 'Losfahren');
  assert.equal(l(tour, G.geheZu(G.LEER, 'hafenkante', 1)), 'Weiter zu: Park Fiction');
  assert.equal(l(tour, G.kommeAn(G.LEER, 'hafenkante', 1, 'park-fiction', JETZT)), 'Zurück zu: Park Fiction');
  assert.equal(l(weg(1)), 'Ich bin da');
  assert.equal(l(ort(1)), 'Weiter zu: Hafenstraße');
  assert.equal(l(ort(5)), 'Zum Ziel');
});

test('Tour vergleicht Fuß und Rad, bittet um Rücksicht und zeigt den letzten Besuch', () => {
  const a = zeige({ sicht: 'tour', tour: 'hafenkante' }, { g: G.bewerte(war(G.LEER, 'pudel'), 'pudel', 5) });
  assert.match(text(a.inhalt), /Zu Fuß 2:10 Std\. Per Rad 2:05 Std\./);
  assert.match(text(a.inhalt), /1,3 km Weg\. Pausen und Lesen sind eingerechnet\./);
  assert.match(text(a.inhalt), /Geh in kleiner Runde und nimm Rücksicht, hier wohnen Leute\./);
  assert.match(text(a.inhalt), /Golden Pudel Club Besucht: heute 5 von 5 Sternen Park Fiction 50 m weiter/);
  assert.ok(!a.inhalt.includes('Von vorn'));
  const mit = text(zeige({ sicht: 'tour', tour: 'hafenkante' }, { g: G.geheZu(G.LEER, 'hafenkante', 1) }).inhalt);
  assert.match(mit, /Von vorn beginnen Tour beenden/);
  assert.ok(!mit.includes('Tour löschen'));
});

test('Weg zeigt Entfernung, Richtung und Karten-Link', () => {
  const a = zeige(weg(1));
  assert.match(text(a.inhalt), /Ort 2 von 6 Park Fiction 50 m Richtung Westen, etwa 1 Minute zu Fuß\./);
  assert.match(a.inhalt, /href="https:\/\/www\.google\.com\/maps\/dir\/\?api=1&amp;destination=53\.5462095,9\.9572961&amp;travelmode=walking"/);
  assert.match(text(a.inhalt), /Diesen Ort auslassen/);
  assert.match(text(zeige(weg(0)).inhalt), /Hier geht es los\./);
});

test('kurzer Weg mit dem Rad: Rad stehen lassen', () => {
  const g = G.setzeModus(G.LEER, 'hafenkante', 'rad');
  assert.match(text(zeige(weg(1), { g }).inhalt), /zu Fuß\. Lass das Rad stehen\./);
  assert.match(text(zeige(weg(4), { g }).inhalt), /mit dem Rad\./);
});

test('Ort zeigt alle Geschichten, die erste offen', () => {
  const a = zeige(ort(0)).inhalt;
  assert.match(a, /Stell Dich mit dem Rücken zur Elbe/);
  assert.equal(anzahl(a, '<details'), 2);
  assert.equal(anzahl(a, ' open'), 0);
  assert.equal(anzahl(zeige(ort(0), { offen: [1] }).inhalt, ' open'), 1);
  assert.match(text(zeige(ort(3)).inhalt), /Zeit für eine Pause\./);
  assert.ok(!zeige(ort(0), { vorlesen: false }).inhalt.includes('Vorlesen'));
});

test('ungeprüfte Geschichten sind gekennzeichnet, geprüfte nicht', () => {
  assert.equal(anzahl(zeige(ort(1)).inhalt, 'noch ungeprüft'), 2);
  const d = structuredClone(inhalt);
  for (const g of d.orte['park-fiction'].geschichten) Object.assign(g, { quelle: 'x', geprueftAm: '2027-01-01' });
  assert.ok(!zeige(ort(1), { inhalt: d, antworten: { 'park-fiction': 1 } }).inhalt.includes('ungeprüft'));
});

test('Bild nur, wenn es eines gibt', () => {
  assert.ok(!zeige(ort(1)).inhalt.includes('<img'));
  const d = structuredClone(inhalt);
  d.orte['park-fiction'].bild = 'bilder/park.jpg';
  assert.match(zeige(ort(1), { inhalt: d }).inhalt, /<img [^>]*src="bilder\/park\.jpg"[^>]*alt="Park Fiction"/);
});

test('Frage: Auflösung erst nach der Antwort', () => {
  const vorher = zeige(ort(1)).inhalt;
  assert.equal(anzahl(vorher, 'data-tun="antwort"'), 3);
  assert.ok(!vorher.includes('erkämpften') && !vorher.includes('richtige Antwort'));
  const richtig = zeige(ort(1), { antworten: { 'park-fiction': 1 } }).inhalt;
  assert.match(text(richtig), /Hochhäuser und Büros \(richtige Antwort\).*Stimmt\. .*erkämpften/);
  assert.equal(anzahl(richtig, ' disabled'), 3);
  assert.match(text(zeige(ort(1), { antworten: { 'park-fiction': 0 } }).inhalt), /Knapp daneben\./);
});

test('Sterne erst nach einem Besuch, dann mit Bedeutung', () => {
  const s = { sicht: 'ort', ort: 'fabrik' };
  assert.match(text(zeige(s).inhalt), /Ich bin gerade hier Sterne kannst Du vergeben, wenn Du hier warst\./);
  assert.equal(anzahl(zeige(s).inhalt, 'data-tun="stern"'), 0);
  const g = war(G.LEER, 'fabrik');
  assert.match(text(zeige(s, { g }).inhalt), /Dein Besuch steht im Logbuch\. Wie war es hier\?/);
  assert.match(text(zeige(s, { g: G.bewerte(g, 'fabrik', 4) }).inhalt), /Deine Sterne Sehr gut\./);
});

test('Ort zeigt, wie oft und wann man da war', () => {
  const g = war(war(G.LEER, 'fabrik', 24 * STUNDE), 'fabrik');
  const t = text(zeige({ sicht: 'ort', ort: 'fabrik' }, { g }).inhalt);
  assert.match(t, /Du warst 2 Mal hier, zuletzt heute\./);
  assert.match(t, /Deine Besuche Heute, 15:00 Uhr Löschen Gestern, 15:00 Uhr Löschen/);
  assert.match(text(zeige({ sicht: 'ort', ort: 'fabrik' }, { g: war(G.LEER, 'fabrik', 72 * STUNDE) }).inhalt), /Du warst einmal hier, zuletzt am 9\. Dezember\./);
});

test('aus einer Tour geöffneter Ort bietet an, dort weiterzulaufen', () => {
  const t = text(zeige({ sicht: 'ort', ort: 'park-fiction', aus: 'hafenkante' }).inhalt);
  assert.match(t, /Hafenkante ab hier laufen/);
  assert.match(t, /Teil der Tour Große Runde/);
});

test('Tagesangaben', () => {
  assert.equal(tagText(JETZT, JETZT), 'Heute');
  assert.equal(tagText(new Date(2026, 11, 11, 23, 59), JETZT), 'Gestern');
  assert.equal(tagText(new Date(2026, 9, 3), JETZT), '3. Oktober');
  assert.equal(tagText(new Date(2025, 9, 3), JETZT), '3. Oktober 2025');
});

test('Logbuch: neueste zuerst, nach Tagen, mit Zählung', () => {
  const g = G.bewerte(war(war(war(G.LEER, 'pudel', 48 * STUNDE), 'pudel'), 'fabrik', 5 * STUNDE), 'fabrik', 3);
  const t = text(zeige('logbuch', { g }).inhalt);
  assert.match(t, /2 von 17 Orten hast Du besucht\. Heute Golden Pudel Club 15:00 Uhr, 2\. Besuch Bewerten Fabrik 10:00 Uhr 3 von 5 Sternen 10\. Dezember Golden Pudel Club 15:00 Uhr, 1\. Besuch/);
  assert.match(text(zeige('logbuch').inhalt), /Hier steht, wann Du wo warst\./);
  assert.ok(!zeige('logbuch').inhalt.includes('Alles löschen'));
  assert.match(text(zeige('logbuch', { speichert: false }).inhalt), /lässt das Speichern gerade nicht zu/);
});

test('Löschen fragt erst nach', () => {
  const g = war(G.LEER, 'pudel');
  assert.ok(!zeige('logbuch', { g }).inhalt.includes('data-tun="loeschealles"'));
  assert.match(text(zeige('logbuch', { g, sicher: 'loeschealles|' }).inhalt), /Wirklich alles löschen Behalten/);
});

test('Karte: Filter, Auswahl und Nachbarn', () => {
  const g = G.merkeOrt(war(G.LEER, 'pudel'), 'chilehaus');
  const n = mehr => anzahl(zeige('karte', { g, ...mehr }).inhalt, 'class="nadel"');
  assert.deepEqual([n(), n({ filter: 'offen' }), n({ filter: 'gemerkt' })], [17, 16, 1]);
  const a = text(zeige('karte', { g, wahl: 'pudel' }).inhalt);
  assert.match(a, /Golden Pudel Club Einmal besucht Ansehen Merken Gleich daneben Park Fiction/);
  assert.match(text(zeige('karte', { filter: 'gemerkt' }).inhalt), /Noch nichts gemerkt/);
  assert.match(text(zeige('karte').inhalt), /© OpenStreetMap/);
  assert.ok(zeige('karte', { standort: [500, 500] }).inhalt.includes('class="ich"'));
});

test('Liste: eigene Sterne zuerst, dann nach Namen', () => {
  const g = G.bewerte(war(G.LEER, 'wasserschloss'), 'wasserschloss', 2);
  const namen = [...zeige('karte', { g, liste: true }).inhalt.matchAll(/data-tun="ort" data-wert="([^|]+)/g)].map(m => m[1]);
  assert.deepEqual(namen.slice(0, 3), ['wasserschloss', 'chilehaus', 'dockland']);
  assert.equal(namen.length, 17);
});

test('Ziel fasst zusammen und bietet nur an, was funktioniert', () => {
  const g = G.bewerte(war(G.LEER, 'pudel'), 'pudel', 5), t = text(zeige({ sicht: 'ziel', tour: 'hafenkante' }, { g }).inhalt);
  assert.match(t, /Geschafft\. 1 von 6 Orten besucht, 1,3 km Weg\. Am besten fandest Du: Golden Pudel Club\./);
  assert.ok(!/Danke sagen|Ort vorschlagen|Anmelden/.test(t));
});

test('Baukasten: speichern erst ab zwei Orten', () => {
  const mit = orte => zeige('eigene', { g: { ...G.LEER, entwurf: G.neuerEntwurf(orte) } });
  assert.match(text(mit([]).inhalt), /Such Dir Orte aus/);
  assert.equal(mit(['pudel']).leiste, '');
  const a = mit(['pudel', 'fabrik']);
  assert.equal(text(a.leiste).trim(), 'Tour speichern');
  assert.match(text(a.inhalt), /2 Orte, .*1\. Golden Pudel Club 2\. Fabrik/);
});

test('eigene Tour erscheint am Start und lässt sich ändern und löschen', () => {
  const g = G.speichereEntwurf({ ...G.LEER, entwurf: { id: null, name: 'Mias Runde', orte: ['pudel', 'fabrik'] } }, 'a');
  assert.match(text(zeige('touren', { g }).inhalt), /Mias Runde/);
  assert.match(text(zeige({ sicht: 'tour', tour: 'eigene-a' }, { g }).inhalt), /Tour ändern Tour löschen/);
});

test('Vorlesen trennt Sätze, aber keine Daten und Abkürzungen', () => {
  assert.deepEqual(saetze([{ titel: 'Titel', text: 'Am 13. November war es kalt. B.B. King kam. „Los!“ Ende.' }]), ['Titel', 'Am 13. November war es kalt.', 'B.B. King kam.', '„Los!“', 'Ende.']);
});

test('Sonderzeichen erscheinen als Text', () => {
  assert.equal(esc(`<b>"&'`), '&lt;b&gt;&quot;&amp;&#39;');
  const d = structuredClone(inhalt), boese = '<b>"&';
  Object.assign(d.orte['park-fiction'], { name: boese, blick: boese, bild: boese, frage: { text: boese, antworten: [boese, boese, boese], richtig: 0, danach: boese } });
  for (const g of d.orte['park-fiction'].geschichten) Object.assign(g, { titel: boese, text: boese });
  d.touren[0].name = boese;
  let g = G.bewerte(G.kommeAn(G.LEER, 'hafenkante', 1, 'park-fiction', JETZT), 'park-fiction', 5);
  g = { ...g, gemerkt: ['park-fiction'], eigene: [{ id: 'eigene-a', name: boese, modus: 'fuss', orte: ['park-fiction', 'pudel'] }], entwurf: { id: null, name: boese, orte: ['park-fiction', 'pudel'] } };
  for (const s of ['touren', 'karte', 'logbuch', 'eigene', weg(1), weg(2), ort(0), ort(1), { sicht: 'ort', ort: 'park-fiction', aus: 'hafenkante' }, { sicht: 'tour', tour: 'hafenkante' }, { sicht: 'tour', tour: 'eigene-a' }, { sicht: 'ziel', tour: 'hafenkante' }]) {
    for (const liste of [true, false]) {
      const a = zeige(s, { inhalt: d, g, liste, wahl: 'park-fiction', antworten: { 'park-fiction': 1 }, meldung: boese });
      assert.ok(!(a.inhalt + a.leiste).includes(boese), JSON.stringify(s));
    }
  }
});

test('Ort einer Tour ohne Besuch: Besuch lässt sich nachtragen', () => {
  const g = { ...G.LEER, lauf: 'hafenkante', stand: { hafenkante: { index: 0, da: true } } };
  assert.match(text(zeige(ort(0), { g }).inhalt), /Ich bin gerade hier/);
  assert.ok(!text(zeige(ort(0), { g: war(g, 'pudel') }).inhalt).includes('gerade hier'));
});

test('Alles löschen nennt eigene Touren', () => {
  const g = { ...G.LEER, eigene: [{ id: 'eigene-a', name: 'A', modus: 'fuss', orte: ['pudel', 'fabrik'] }] };
  assert.match(text(zeige('logbuch', { g, sicher: 'loeschealles|' }).inhalt), /Alles löschen, auch eigene Touren Behalten/);
});
