import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ansicht, esc } from '../js/ansicht.js';
import { START, oeffneTour, weiter, springe, setzeModus, antworte } from '../js/stand.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const kopie = () => structuredClone(inhalt);
const vorschau = oeffneTour(inhalt, 'hafenkante');
const ort = (i, schritte = 0, daten = inhalt) => {
  let s = springe(vorschau, i);
  while (schritte--) s = weiter(s, daten);
  return s;
};
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const anzahl = (html, s) => html.split(s).length - 1;

test('Start zeigt vier Tour-Kacheln und den Hobby-Hinweis', () => {
  const a = ansicht(START, inhalt, null);
  assert.equal(anzahl(a.inhalt, 'data-tun="tour"'), 4);
  assert.match(text(a.inhalt), /Ein Hobbyprojekt, keine offizielle Stadtführung\. Ich kann mich irren, und Du bist auf eigene Verantwortung unterwegs\./);
  assert.match(text(a.inhalt), /2:10 Std\. zu Fuß/);
  assert.match(text(a.inhalt), /3:50 Std\. per Rad/);
  assert.ok(!a.inhalt.includes('fortsetzen'));
  assert.equal(a.knopf, null);
});

test('Start mit gemerktem Stand: erste Kachel führt zurück in die Tour', () => {
  const { inhalt: html } = ansicht(START, inhalt, ort(2));
  assert.match(text(html), /Weiter mit Hafenkante Ort 3 von 6/);
  assert.ok(html.indexOf('data-tun="fortsetzen"') < html.indexOf('data-tun="tour"'));
});

test('Vorschau vergleicht Fuß und Rad und bittet um Rücksicht', () => {
  const a = ansicht(vorschau, inhalt, null);
  assert.match(text(a.inhalt), /Zu Fuß 2:10 Std\. .*Per Rad 2:05 Std\./);
  assert.match(text(a.inhalt), /1,3 km Weg\. Pausen und Lesen sind eingerechnet\./);
  assert.match(text(a.inhalt), /Geh in kleiner Runde und nimm Rücksicht, hier wohnen Leute\./);
  assert.equal(anzahl(a.inhalt, 'data-tun="ort"'), 6);
  assert.equal(a.knopf.text, 'Loslaufen');
  assert.equal(ansicht(setzeModus(vorschau, 'rad'), inhalt, null).knopf.text, 'Losfahren');
});

test('Weg zeigt Entfernung, Richtung und Karten-Link', () => {
  const a = ansicht(ort(1), inhalt, null);
  assert.match(text(a.inhalt), /50 m/);
  assert.match(text(a.inhalt), /Richtung Westen, etwa 1 Minute zu Fuß/);
  assert.match(text(a.inhalt), /2 von 6/);
  assert.match(a.inhalt, /href="https:\/\/www\.google\.com\/maps\/dir\/\?api=1&amp;destination=53\.5462095,9\.9572961&amp;travelmode=walking"/);
  assert.equal(a.knopf.text, 'Ich bin da');
  assert.match(text(ansicht(ort(0), inhalt, null).inhalt), /Hier geht es los\./);
});

test('kurzer Weg mit dem Rad: Rad stehen lassen', () => {
  assert.match(text(ansicht(setzeModus(ort(1), 'rad'), inhalt, null).inhalt), /Lass das Rad stehen\./);
  const weit = text(ansicht(setzeModus(ort(4), 'rad'), inhalt, null).inhalt);
  assert.match(weit, /mit dem Rad/);
  assert.ok(!weit.includes('stehen'));
});

test('Ort ohne Geschichte lädt zur Pause ein und führt weiter', () => {
  const a = ansicht(ort(3), inhalt, null);
  assert.match(text(a.inhalt), /Zeit für eine Pause\./);
  assert.equal(a.knopf.text, 'Weiter zu: Molotow');
  const letzter = springe(oeffneTour(inhalt, 'schanze'), 3);
  assert.equal(ansicht(letzter, inhalt, null).knopf.text, 'Zum Ziel');
});

test('Knöpfe führen durch Geschichten und Frage', () => {
  assert.equal(ansicht(ort(1, 1), inhalt, null).knopf.text, 'Weiterlesen');
  assert.equal(ansicht(ort(1, 2), inhalt, null).knopf.text, 'Eine Frage noch');
  assert.equal(ansicht(ort(1, 3), inhalt, null).knopf.text, 'Weiter zu: Hafenstraße');
  assert.equal(ansicht(ort(5, 4), inhalt, null).knopf.text, 'Zum Ziel');
});

test('Blickrichtung steht nur vor der ersten Geschichte', () => {
  assert.match(ansicht(ort(1, 1), inhalt, null).inhalt, /Schau über die Elbe/);
  assert.ok(!ansicht(ort(1, 2), inhalt, null).inhalt.includes('Schau über die Elbe'));
});

test('ungeprüfte Geschichten sind gekennzeichnet, geprüfte nicht', () => {
  assert.match(ansicht(ort(1, 1), inhalt, null).inhalt, /ungeprüft/);
  const d = kopie();
  for (const g of d.orte['park-fiction'].geschichten) Object.assign(g, { quelle: 'x', geprueftAm: '2027-01-01' });
  assert.ok(!ansicht(ort(1, 1), d, null).inhalt.includes('ungeprüft'));
});

test('Bild nur, wenn es eines gibt', () => {
  assert.ok(!ansicht(ort(1, 1), inhalt, null).inhalt.includes('<img'));
  const d = kopie();
  d.orte['park-fiction'].bild = 'bilder/park.jpg';
  assert.match(ansicht(ort(1, 1), d, null).inhalt, /<img [^>]*src="bilder\/park\.jpg"[^>]*alt="Park Fiction"/);
});

test('Frage: Auflösung erst nach der Antwort', () => {
  const offen = ort(1, 3);
  const vorher = ansicht(offen, inhalt, null).inhalt;
  assert.equal(anzahl(vorher, 'data-tun="antwort"'), 3);
  assert.ok(!vorher.includes('erkämpften'));
  const richtig = ansicht(antworte(offen, 1), inhalt, null).inhalt;
  assert.match(text(richtig), /Stimmt\. .*erkämpften/);
  assert.match(text(ansicht(antworte(offen, 0), inhalt, null).inhalt), /Knapp daneben\./);
  assert.equal(anzahl(richtig, 'disabled'), 3);
  assert.match(text(richtig), /Hochhäuser und Büros \(richtige Antwort\)/);
  assert.ok(!vorher.includes('richtige Antwort'));
});

test('Ziel bietet nur an, was funktioniert', () => {
  const a = ansicht({ ...ort(5), phase: 'ziel' }, inhalt, null);
  assert.match(text(a.inhalt), /Geschafft\./);
  assert.match(text(a.inhalt), /Tour teilen/);
  assert.match(text(a.inhalt), /Andere Tour/);
  assert.ok(!/Danke sagen|Ort vorschlagen/.test(a.inhalt));
  assert.equal(a.knopf, null);
});

test('Sonderzeichen erscheinen als Text', () => {
  assert.equal(esc(`<b>"&'`), '&lt;b&gt;&quot;&amp;&#39;');
  const d = kopie();
  const boese = '<b>"&';
  Object.assign(d.orte['park-fiction'], { name: boese, blick: boese, bild: boese, frage: { text: boese, antworten: [boese, boese, boese], richtig: 0, danach: boese } });
  Object.assign(d.orte['park-fiction'].geschichten[0], { titel: boese, text: boese });
  d.touren[0].name = boese;
  for (const s of [START, vorschau, ort(1), ort(1, 1), antworte(ort(1, 3), 0)]) {
    assert.ok(!ansicht(s, d, ort(1)).inhalt.includes(boese), s.phase);
  }
});
