import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weg, summe, dauerText, entfernungText, himmelsrichtung, kartenLink, form } from '../js/wege.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const tour = id => inhalt.touren.find(t => t.id === id);

test('Gesamtdauer je Tour', () => {
  const soll = { hafenkante: [130, 125], schanze: [105, 95], backstein: [75, 65], runde: [320, 230] };
  for (const [id, [fuss, rad]] of Object.entries(soll)) {
    assert.equal(summe(inhalt, tour(id), 'fuss').minuten, fuss, id);
    assert.equal(summe(inhalt, tour(id), 'rad').minuten, rad, id);
  }
});

test('einzelne Wege der Hafenkante', () => {
  const kurz = weg(inhalt, tour('hafenkante'), 1, 'rad');
  assert.equal(Math.round(kurz.meter), 44);
  assert.equal(kurz.nah, true);
  assert.equal(himmelsrichtung(kurz.grad), 'Westen');
  assert.equal(kurz.minuten, 1);
  const lang = weg(inhalt, tour('hafenkante'), 4, 'fuss');
  assert.equal(Math.round(lang.meter), 555);
  assert.equal(lang.nah, false);
  assert.equal(lang.minuten, 7);
});

test('gemessener Weg geht vor', () => {
  const t = { ...tour('hafenkante'), gemessen: { 'pudel>park-fiction': 600 } };
  const w = weg(inhalt, t, 1, 'fuss');
  assert.equal(w.meter, 600);
  assert.equal(w.nah, false);
});

test('Texte für Entfernung und Dauer', () => {
  assert.equal(entfernungText(10), '50 m');
  assert.equal(entfernungText(44), '50 m');
  assert.equal(entfernungText(285), '300 m');
  assert.equal(entfernungText(980), '1,0 km');
  assert.equal(entfernungText(1289), '1,3 km');
  assert.equal(dauerText(130), '2:10');
  assert.equal(dauerText(65), '1:05');
});

test('Himmelsrichtung läuft über Norden', () => {
  assert.equal(himmelsrichtung(359), 'Norden');
  assert.equal(himmelsrichtung(3), 'Norden');
  assert.equal(himmelsrichtung(315), 'Nordwesten');
});

test('Karten-Link', () => {
  const basis = 'https://www.google.com/maps/dir/?api=1&destination=53.5462095,9.9572961&travelmode=';
  const ort = inhalt.orte['park-fiction'];
  assert.equal(kartenLink(ort, 'rad', false), basis + 'bicycling');
  assert.equal(kartenLink(ort, 'rad', true), basis + 'walking');
  assert.equal(kartenLink(ort, 'fuss', false), basis + 'walking');
});

test('form bleibt im Rahmen, Norden oben', () => {
  for (const t of inhalt.touren) for (const [x, y] of form(inhalt, t, 139, 96, 8)) {
    assert.ok(x >= 7.99 && x <= 131.01 && y >= 7.99 && y <= 88.01, `${t.id} ${x} ${y}`);
  }
  const p = form(inhalt, tour('schanze'), 139, 96, 8);
  assert.ok(p[1][1] < p[0][1], 'Rote Flora liegt nördlich der Schilleroper');
});
