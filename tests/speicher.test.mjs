import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lade, merke, raeumeAuf, pruefe } from '../js/speicher.js';
import { START } from '../js/stand.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const speicher = (anfang = {}) => {
  const m = new Map(Object.entries(anfang));
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};
const unterwegs = { tour: 'hafenkante', modus: 'rad', index: 2, phase: 'geschichte', karte: 1, antwort: null };

test('gemerkter Stand kommt unverändert zurück', () => {
  const s = speicher();
  merke(s, unterwegs);
  assert.deepEqual(lade(s, inhalt), unterwegs);
});

test('Start und Vorschau lassen den gemerkten Stand stehen, Ziel löscht ihn', () => {
  const s = speicher();
  merke(s, unterwegs);
  merke(s, START);
  merke(s, { ...START, tour: 'schanze', phase: 'vorschau' });
  assert.deepEqual(lade(s, inhalt), unterwegs);
  merke(s, { ...unterwegs, phase: 'ziel' });
  assert.equal(lade(s, inhalt), null);
});

test('lade() gibt null bei unbrauchbarem Stand', () => {
  const mit = (aenderung, v = 2) => JSON.stringify({ v, stand: { ...unterwegs, ...aenderung } });
  const faelle = ['{kaputt', 'null', '{"v":2}', mit({}, 1), mit({ tour: 'weg' }), mit({ index: 99 }), mit({ index: -1 }),
    mit({ index: '1' }), mit({ phase: 'quatsch' }), mit({ phase: 'vorschau' }), mit({ karte: 9 }), mit({ modus: 'boot' }),
    mit({ index: 3, phase: 'frage', karte: 0 }), mit({ antwort: 7 })];
  for (const f of faelle) assert.equal(lade(speicher({ fa_stand: f }), inhalt), null, f);
  assert.equal(lade(speicher(), inhalt), null);
});

test('gesperrter Speicher wirft nie', () => {
  const nein = () => { throw new Error('gesperrt'); };
  for (const s of [{ getItem: nein, setItem: nein, removeItem: nein }, null]) {
    assert.equal(lade(s, inhalt), null);
    merke(s, unterwegs);
    merke(s, { ...unterwegs, phase: 'ziel' });
    raeumeAuf(s);
  }
});

test('raeumeAuf() lässt fremde Schlüssel und den Stand stehen', () => {
  const s = speicher({ fa_stations: '1', fa_routes: '1', fa_visited: '1', fa_selected_tour: '1', fa_saved_tours: '1', fa_prefs: '1', festival_x: '1', fa_stand: 'x' });
  raeumeAuf(s);
  assert.deepEqual([...s.m.keys()], ['festival_x', 'fa_stand']);
});

test('pruefe() lässt nur Verlaufseinträge durch, die zu den Inhalten passen', () => {
  assert.deepEqual(pruefe(START, inhalt), START);
  assert.deepEqual(pruefe(unterwegs, inhalt), unterwegs);
  const vorschau = { ...START, tour: 'schanze', modus: 'rad', phase: 'vorschau' };
  assert.deepEqual(pruefe(vorschau, inhalt), vorschau);
  assert.equal(pruefe({ ...unterwegs, index: 99, phase: 'ziel' }, inhalt).index, 5);
  for (const s of [null, undefined, {}, { ...unterwegs, tour: 'weg' }, { ...unterwegs, karte: 9 }, { ...vorschau, tour: 'weg' },
    { ...vorschau, modus: 'boot' }, { ...unterwegs, phase: 'ziel', tour: 'weg' }]) assert.equal(pruefe(s, inhalt), null, JSON.stringify(s));
});
