import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));
const { orte, touren } = inhalt;
const alleOrte = Object.entries(orte);

test('jede Tour verweist nur auf vorhandene Orte', () => {
  assert.equal(touren.length, 4);
  for (const t of touren) for (const id of t.orte) assert.ok(orte[id], `${t.id}: ${id}`);
});

test('Tourreihenfolge Hafenkante', () => {
  assert.deepEqual(touren[0].orte, ['pudel', 'park-fiction', 'hafenstrasse', 'strandpauli', 'molotow', 'grosse-freiheit']);
  assert.equal(touren[0].modus, 'fuss');
  assert.equal(touren[3].modus, 'rad');
});

test('jede Frage hat genau drei Antworten und richtig zeigt auf eine davon', () => {
  for (const [id, o] of alleOrte) {
    if (!o.frage) continue;
    assert.equal(o.frage.antworten.length, 3, id);
    assert.ok(o.frage.antworten[o.frage.richtig], id);
  }
});

test('geprüft nur mit Quelle', () => {
  for (const [id, o] of alleOrte) for (const g of o.geschichten) {
    if (g.geprueftAm !== null) assert.ok(g.quelle, `${id}: ${g.titel}`);
  }
});

test('bekannte Fehler sind nicht übernommen', () => {
  const text = JSON.stringify(inhalt);
  for (const s of ['Tag nach der Deutschen Einheit', 'fand sein Theater nie', 'BrewDog', 'Zu rund für alles', 'Weltwirtschaftskrise']) {
    assert.ok(!text.includes(s), s);
  }
  assert.equal(orte['rote-flora'].frage, null);
});

test('keine Gedankenstriche', () => {
  for (const [id, o] of alleOrte) {
    const texte = [o.name, o.blick ?? '', ...o.geschichten.flatMap(g => [g.titel, g.text]),
      ...(o.frage ? [o.frage.text, o.frage.danach, ...o.frage.antworten] : [])];
    for (const t of texte) assert.ok(!/—| – /.test(t), `${id}: ${t}`);
  }
});
