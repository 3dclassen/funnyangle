import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { START, weiter, zurueck, oeffneTour, springe, setzeModus, antworte } from '../js/stand.js';

const inhalt = JSON.parse(readFileSync(new URL('../data/touren.json', import.meta.url), 'utf8'));

function ablauf(id) {
  const folge = [oeffneTour(inhalt, id)];
  while (folge.at(-1).phase !== 'ziel' && folge.length < 200) folge.push(weiter(folge.at(-1), inhalt));
  return folge;
}

test('öffnen zeigt die Vorschau mit passendem Verkehrsmittel', () => {
  assert.deepEqual(oeffneTour(inhalt, 'runde'), { ...START, tour: 'runde', modus: 'rad', phase: 'vorschau' });
});

test('jede Tour endet am Ziel, jeder Ort kommt genau einmal dran', () => {
  for (const t of inhalt.touren) {
    const folge = ablauf(t.id);
    assert.equal(folge.at(-1).phase, 'ziel', t.id);
    assert.deepEqual(folge.filter(s => s.phase === 'weg').map(s => s.index), t.orte.map((_, i) => i), t.id);
  }
});

test('zurueck() nimmt jeden Schritt der ganzen Tour exakt zurück', () => {
  for (const t of inhalt.touren) {
    const folge = ablauf(t.id);
    for (let i = folge.length - 1; i > 0; i--) assert.deepEqual(zurueck(folge[i], inhalt), folge[i - 1], `${t.id} ${i}`);
    assert.deepEqual(zurueck(folge[0], inhalt), START);
  }
});

test('Ort ohne Geschichte und ohne Frage führt direkt zum nächsten Weg', () => {
  const s = weiter(springe(oeffneTour(inhalt, 'hafenkante'), 3), inhalt);
  assert.equal(s.phase, 'weg');
  assert.equal(s.index, 4);
});

test('springe auf einen Ort und weiter() bleibt in der Tour', () => {
  const s = springe(oeffneTour(inhalt, 'hafenkante'), 4);
  assert.equal(s.phase, 'weg');
  assert.deepEqual(weiter(s, inhalt), { ...s, phase: 'geschichte' });
});

test('zweite Antwort ändert die erste nicht, die nächste Frage ist wieder offen', () => {
  const frage = ablauf('hafenkante').find(s => s.phase === 'frage');
  const s = antworte(antworte(frage, 0), 1);
  assert.equal(s.antwort, 0);
  assert.equal(weiter(s, inhalt).antwort, null);
  assert.equal(zurueck(s, inhalt).antwort, null);
});

test('Verkehrsmittel wechseln verändert den alten Stand nicht', () => {
  const s = oeffneTour(inhalt, 'hafenkante');
  assert.equal(setzeModus(s, 'rad').modus, 'rad');
  assert.equal(s.modus, 'fuss');
});
