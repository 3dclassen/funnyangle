import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../js/gedaechtnis.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const speicher = (anfang = {}) => {
  const m = new Map(Object.entries(anfang));
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};
const STUNDE = 3600e3, T0 = Date.UTC(2026, 11, 12, 12);

test('Besuch zählt, aber derselbe Ort innerhalb von drei Stunden nur einmal', () => {
  let g = G.besuche(G.LEER, 'pudel', T0);
  g = G.besuche(g, 'pudel', T0 + 2 * STUNDE);
  g = G.besuche(g, 'park-fiction', T0 + 2 * STUNDE);
  assert.equal(G.besucheVon(g, 'pudel').length, 1);
  g = G.besuche(g, 'pudel', T0 + 4 * STUNDE);
  assert.deepEqual(G.besucheVon(g, 'pudel').map(b => b.zeit), [T0, T0 + 4 * STUNDE]);
  assert.deepEqual(G.LEER.besuche, [], 'LEER bleibt leer');
});

test('Uhr zurückgestellt: Besuch zählt trotzdem', () => {
  const g = G.besuche(G.besuche(G.LEER, 'pudel', T0), 'pudel', T0 - 48 * STUNDE);
  assert.equal(G.besucheVon(g, 'pudel').length, 2);
  assert.equal(G.besucheVon(g, 'pudel')[0].zeit, T0 - 48 * STUNDE, 'nach Zeit sortiert');
});

test('Sterne gibt es nur nach einem Besuch, gleicher Stern nimmt sie zurück', () => {
  assert.deepEqual(G.bewerte(G.LEER, 'pudel', 5).sterne, {});
  let g = G.bewerte(G.besuche(G.LEER, 'pudel', T0), 'pudel', 5);
  assert.equal(g.sterne.pudel, 5);
  assert.equal(G.bewerte(g, 'pudel', 3).sterne.pudel, 3);
  assert.equal(G.bewerte(g, 'pudel', 5).sterne.pudel, undefined);
  for (const n of [0, 6, 2.5, NaN]) assert.equal(G.bewerte(g, 'pudel', n), g);
});

test('letzter gelöschter Besuch nimmt die Sterne mit, vorher bleiben sie', () => {
  let g = G.besuche(G.besuche(G.LEER, 'pudel', T0), 'pudel', T0 + 5 * STUNDE);
  g = G.bewerte(g, 'pudel', 4);
  g = G.loescheBesuch(g, 'pudel', T0);
  assert.equal(g.sterne.pudel, 4);
  g = G.loescheBesuch(g, 'pudel', T0 + 5 * STUNDE);
  assert.deepEqual([g.besuche, g.sterne], [[], {}]);
});

test('jede Tour hat ihren eigenen Stand', () => {
  let g = G.geheZu(G.LEER, 'hafenkante', 2);
  g = G.kommeAn(g, 'hafenkante', 2, 'hafenstrasse', T0);
  g = G.geheZu(g, 'schanze', 1);
  assert.equal(g.lauf, 'schanze');
  assert.deepEqual(G.standVon(g, inhalt, 'hafenkante'), { index: 2, da: true });
  assert.deepEqual(G.standVon(g, inhalt, 'schanze'), { index: 1, da: false });
  assert.equal(G.standVon(g, inhalt, 'backstein'), null);
  assert.equal(G.besucheVon(g, 'hafenstrasse').length, 1);
});

test('beenden räumt nur diese Tour weg, Besuche bleiben', () => {
  let g = G.geheZu(G.kommeAn(G.LEER, 'hafenkante', 0, 'pudel', T0), 'schanze', 1);
  g = G.beende(g, 'hafenkante');
  assert.equal(g.lauf, 'schanze');
  g = G.beende(g, 'schanze');
  assert.equal(g.lauf, null);
  assert.deepEqual(g.stand, {});
  assert.equal(g.besuche.length, 1);
});

test('merken geht an und aus', () => {
  const g = G.merkeOrt(G.LEER, 'chilehaus');
  assert.deepEqual(g.gemerkt, ['chilehaus']);
  assert.deepEqual(G.merkeOrt(g, 'chilehaus').gemerkt, []);
});

test('eigene Tour: zusammenstellen, umsortieren, speichern, ändern, löschen', () => {
  let g = { ...G.LEER, entwurf: G.neuerEntwurf(['pudel', 'fabrik']) };
  g = G.imEntwurf(g, 'chilehaus');
  g = G.imEntwurf(g, 'pudel');
  g = G.imEntwurf(g, 'pudel');
  assert.deepEqual(g.entwurf.orte, ['fabrik', 'chilehaus', 'pudel']);
  g = G.schiebe(g, 'pudel', -1);
  assert.deepEqual(g.entwurf.orte, ['fabrik', 'pudel', 'chilehaus']);
  assert.equal(G.schiebe(g, 'fabrik', -1), g);
  g = G.speichereEntwurf(g, 'abc');
  assert.equal(g.entwurf, null);
  const t = G.tourVon(g, inhalt, 'eigene-abc');
  assert.deepEqual([t.name, t.modus, t.orte, t.eigen], ['Meine Tour', 'fuss', ['fabrik', 'pudel', 'chilehaus'], true]);
  g = G.geheZu(g, 'eigene-abc', 2);
  g = { ...g, entwurf: G.entwurfAus(t) };
  g = G.imEntwurf(g, 'chilehaus');
  g = G.speichereEntwurf({ ...g, entwurf: { ...g.entwurf, name: '  Runde mit Mia ' } }, 'egal');
  assert.equal(g.eigene.length, 1);
  assert.equal(g.eigene[0].name, 'Runde mit Mia');
  assert.equal(G.standVon(g, inhalt, 'eigene-abc'), null, 'geänderte Orte: Stand beginnt neu');
  g = G.loescheTour(g, 'eigene-abc');
  assert.deepEqual([g.eigene, g.lauf, g.stand], [[], null, {}]);
});

test('Entwurf mit weniger als zwei Orten wird nicht gespeichert', () => {
  const g = { ...G.LEER, entwurf: G.neuerEntwurf(['pudel']) };
  assert.equal(G.speichereEntwurf(g, 'x'), g);
});

test('mehrere eigene Touren bekommen unterscheidbare Namen', () => {
  let g = G.speichereEntwurf({ ...G.LEER, entwurf: G.neuerEntwurf(['pudel', 'fabrik']) }, 'a');
  g = G.speichereEntwurf({ ...g, entwurf: G.neuerEntwurf(['pudel', 'fabrik']) }, 'b');
  assert.deepEqual(g.eigene.map(t => t.name), ['Meine Tour', 'Meine Tour 2']);
});

test('speichern und laden ergibt dasselbe', () => {
  const s = speicher();
  let g = G.bewerte(G.kommeAn(G.LEER, 'hafenkante', 1, 'park-fiction', T0), 'park-fiction', 4);
  g = G.merkeOrt(G.setzeModus(g, 'hafenkante', 'rad'), 'fabrik');
  assert.equal(G.speichere(s, g), true);
  assert.deepEqual(G.lade(s, inhalt), g);
});

test('alter Stand wird übernommen, ohne Besuche zu erfinden', () => {
  const alt = (phase, v = 2) => JSON.stringify({ v, stand: { tour: 'hafenkante', modus: 'rad', index: 2, phase, karte: 1, antwort: null } });
  const s = speicher({ fa_stand: alt('geschichte') });
  const g = G.lade(s, inhalt);
  assert.deepEqual([g.lauf, g.stand, g.modus, g.besuche], ['hafenkante', { hafenkante: { index: 2, da: true } }, { hafenkante: 'rad' }, []]);
  assert.equal(G.lade(speicher({ fa_stand: alt('weg') }), inhalt).stand.hafenkante.da, false);
  for (const f of ['{kaputt', 'null', alt('weg', 1), '{"v":2,"stand":{"tour":"weg","index":0}}', '{"v":2,"stand":{"tour":"hafenkante","index":99}}']) {
    assert.deepEqual(G.lade(speicher({ fa_stand: f }), inhalt), G.LEER, f);
  }
  G.speichere(s, g);
  assert.equal(s.m.has('fa_stand'), false);
});

test('kaputte Daten: Brauchbares bleibt, der Rest fällt weg', () => {
  const mit = daten => G.lade(speicher({ fa_logbuch: JSON.stringify({ v: 1, ...daten }) }), inhalt);
  const g = mit({
    besuche: [{ ort: 'pudel', zeit: T0 }, { ort: 5, zeit: T0 }, null, { ort: 'fabrik', zeit: 'x' }],
    sterne: { pudel: 5, fabrik: 9, molotow: '3' }, gemerkt: ['pudel', 7, 'pudel'], stand: { hafenkante: { index: -1 }, schanze: { index: 1, da: 1 } },
    modus: { hafenkante: 'boot', schanze: 'rad' }, eigene: [{ id: 'eigene-a', name: 'A', orte: ['pudel', 'fabrik', 'pudel'] }, { id: 'hafenkante', name: 'B', orte: ['pudel', 'fabrik'] }, 3], lauf: 'gibtsnicht', entwurf: 4
  });
  assert.deepEqual(g.besuche, [{ ort: 'pudel', zeit: T0 }]);
  assert.deepEqual(g.sterne, { pudel: 5 });
  assert.deepEqual(g.gemerkt, ['pudel']);
  assert.deepEqual(g.stand, { schanze: { index: 1, da: true } });
  assert.deepEqual(g.modus, { schanze: 'rad' });
  assert.deepEqual(g.eigene, [{ id: 'eigene-a', name: 'A', modus: 'fuss', orte: ['pudel', 'fabrik'] }]);
  assert.deepEqual([g.lauf, g.entwurf], [null, null]);
  for (const f of ['{kaputt', 'null', '[]', '7', '{"v":1,"besuche":{}}']) assert.deepEqual(G.lade(speicher({ fa_logbuch: f }), inhalt), G.LEER, f);
});

test('Ort verschwindet aus den Inhalten: Logbuch behält ihn, Tour läuft ohne ihn', () => {
  const ohne = structuredClone(inhalt);
  delete ohne.orte.fabrik;
  ohne.touren.pop();
  let g = G.besuche(G.LEER, 'fabrik', T0);
  g = { ...g, eigene: [{ id: 'eigene-a', name: 'A', modus: 'fuss', orte: ['fabrik', 'pudel', 'molotow'] }, { id: 'eigene-b', name: 'B', modus: 'fuss', orte: ['fabrik', 'pudel'] }] };
  g = G.geheZu(g, 'eigene-a', 2);
  const s = speicher();
  G.speichere(s, g);
  const neu = G.lade(s, ohne);
  assert.equal(neu.besuche.length, 1);
  assert.deepEqual(G.touren(neu, ohne).filter(t => t.eigen).map(t => t.orte), [['pudel', 'molotow']]);
  assert.equal(G.standVon(neu, ohne, 'eigene-a'), null);
  assert.equal(neu.eigene.length, 2, 'gespeichert bleibt beides');
});

test('gesperrter oder voller Speicher wirft nie', () => {
  const nein = () => { throw new Error('gesperrt'); };
  for (const s of [{ getItem: nein, setItem: nein, removeItem: nein }, null]) {
    assert.deepEqual(G.lade(s, inhalt), G.LEER);
    assert.equal(G.speichere(s, G.LEER), false);
    G.raeumeAuf(s);
  }
});

test('voller Speicher behält den alten Stand', () => {
  const s = speicher({ fa_stand: 'alt' });
  s.setItem = () => { throw new Error('voll'); };
  G.speichere(s, G.LEER);
  assert.equal(s.m.get('fa_stand'), 'alt');
});

test('raeumeAuf() lässt fremde Schlüssel und das Logbuch stehen', () => {
  const s = speicher({ fa_stations: '1', fa_routes: '1', fa_visited: '1', fa_selected_tour: '1', fa_saved_tours: '1', fa_prefs: '1', festival_x: '1', fa_logbuch: 'x' });
  G.raeumeAuf(s);
  assert.deepEqual([...s.m.keys()], ['festival_x', 'fa_logbuch']);
});

test('pruefe() lässt nur Seiten durch, die es gibt', () => {
  const ja = [{ sicht: 'touren' }, { sicht: 'karte' }, { sicht: 'logbuch' }, { sicht: 'tour', tour: 'schanze' }, { sicht: 'weg', tour: 'schanze', index: 3 },
    { sicht: 'ort', ort: 'pudel' }, { sicht: 'ort', ort: 'pudel', tour: 'hafenkante', index: 0 }, { sicht: 'ort', ort: 'pudel', aus: 'hafenkante' }, { sicht: 'ziel', tour: 'runde' }];
  for (const r of ja) assert.deepEqual(G.pruefe(r, G.LEER, inhalt), r);
  const nein = [null, undefined, {}, 'x', { sicht: 'konto' }, { sicht: 'constructor' }, { sicht: 'tour' }, { sicht: 'tour', tour: 'weg' }, { sicht: 'weg', tour: 'schanze', index: 4 }, { sicht: 'weg', tour: 'schanze' },
    { sicht: 'ort', ort: 'weg' }, { sicht: 'ort', ort: 'toString' }, { sicht: 'ort', ort: 'fabrik', tour: 'hafenkante', index: 0 }, { sicht: 'eigene' }];
  for (const r of nein) assert.equal(G.pruefe(r, G.LEER, inhalt), null, JSON.stringify(r));
  assert.ok(G.pruefe({ sicht: 'eigene' }, { ...G.LEER, entwurf: G.neuerEntwurf([]) }, inhalt));
});

test('Orte aus einem geteilten Link: nur bekannte, keine doppelt', () => {
  assert.deepEqual(G.orteAusLink('pudel,weg,pudel,chilehaus,<script>', inhalt), ['pudel', 'chilehaus']);
  assert.deepEqual(G.orteAusLink('', inhalt), []);
});

test('ein neuer Entwurf verdrängt keinen angefangenen', () => {
  const neu = G.neuerEntwurf(['chilehaus', 'dockland']), mit = entwurf => ({ ...G.LEER, entwurf });
  const g = G.wechsleEntwurf(mit({ id: null, name: 'Halb fertig', orte: ['pudel', 'fabrik'] }), neu, 'a');
  assert.deepEqual([g.entwurf, g.eigene.map(t => [t.name, t.orte])], [neu, [['Halb fertig', ['pudel', 'fabrik']]]]);
  for (const alt of [null, G.neuerEntwurf(['pudel']), neu, { id: 'eigene-x', name: 'X', orte: ['pudel', 'fabrik'] }]) {
    assert.deepEqual(G.wechsleEntwurf(mit(alt), neu, 'a').eigene, []);
  }
});
