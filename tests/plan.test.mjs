import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/plan.js';

const lies = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const { orte } = JSON.parse(lies('../data/touren.json'));
const nah = (a, b, name) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < .01, `${name}: ${a} statt ${b}`));

test('jeder Ort liegt auf dem Plan, gleiche Lage wie beim Zeichnen', () => {
  for (const [id, o] of Object.entries(orte)) assert.ok(P.liegtDrauf(P.punkt(o)), id);
  nah(P.punkt(orte.pudel), [583.2, 640], 'pudel');
  nah(P.punkt(orte.chilehaus), [1161.8, 446], 'chilehaus');
  assert.equal(P.liegtDrauf(P.punkt({ lat: 48.1, lng: 11.5 })), false, 'München');
});

test('ausschnitt zeigt alle Punkte mit Rand im gewünschten Verhältnis', () => {
  for (const v of [.6, 1, 1.85]) {
    const [x, y, b, h] = P.ausschnitt([[10, 10], [110, 40]], 20, v);
    assert.ok(Math.abs(b / h - v) < 1e-9);
    assert.ok(x <= -9.999 && y <= -9.999 && x + b >= 129.999 && y + h >= 59.999, String([x, y, b, h]));
  }
  assert.deepEqual(P.ausschnitt([[50, 50]], 10, 1), [40, 40, 20, 20]);
});

test('zoomen lässt die angefasste Stelle stehen und hält die Grenzen ein', () => {
  nah(P.zoome([400, 200, 400, 600], 2, .25, .5), [450, 350, 200, 300], 'Stelle');
  assert.equal(P.zoome([400, 200, 400, 600], 100)[2], 70);
  assert.equal(P.zoome([400, 200, 400, 600], .01)[2], 1200);
});

test('die Mitte bleibt auf der Zeichnung', () => {
  for (const [dx, dy] of [[9e9, 9e9], [-9e9, -9e9]]) {
    const [x, y, b, h] = P.verschiebe([400, 200, 400, 600], dx, dy);
    assert.ok(P.liegtDrauf([x + b / 2, y + h / 2]));
  }
});

test('passe ändert nur die Höhe um die Mitte', () => nah(P.passe([0, 0, 100, 100], .5), [0, -50, 100, 200], 'passe'));

test('die Zeichnung enthält nur Pfade und bringt nichts Fremdes mit', () => {
  const svg = lies('../data/stadtplan.svg');
  assert.match(svg, /id="stadt"/);
  assert.deepEqual([...new Set(svg.match(/<\w+/g))].sort(), ['<g', '<path', '<svg']);
  assert.ok(svg.length < 140000, `${svg.length} Zeichen`);
});
