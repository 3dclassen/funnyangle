import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const wurzel = new URL('../', import.meta.url);
const lies = p => readFileSync(new URL(p, wurzel));
const ORIGIN = 'https://beispiel.test/funnyangle/';

// Führt sw.js mit nachgebautem Browser aus und gibt die Ereignisse zum Auslösen zurück.
function umgebung({ speicher = {}, kaputt = null } = {}) {
  const handler = {}, protokoll = [];
  const lager = new Map(Object.entries(speicher).map(([k, v]) => [k, new Map(Object.entries(v))]));
  const abs = r => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
  const oeffne = name => {
    if (!lager.has(name)) lager.set(name, new Map());
    const m = lager.get(name);
    return { put: async (r, a) => { m.set(abs(r), a); }, match: async r => m.get(abs(r)) };
  };
  const self = {
    addEventListener: (n, f) => { handler[n] = f; },
    skipWaiting: async () => { protokoll.push('skipWaiting'); },
    clients: { claim: async () => { protokoll.push('claim'); } },
    registration: { scope: ORIGIN }, location: new URL('sw.js', ORIGIN)
  };
  const fetch = async (r, o) => {
    protokoll.push(`netz ${abs(r).replace(ORIGIN, '')} ${o?.cache ?? ''}`.trim());
    if (kaputt && abs(r).endsWith(kaputt)) return { ok: false, status: 404 };
    const a = { ok: true, von: abs(r), json: async () => ({ orte: { a: { bild: 'bilder/a.jpg' }, b: { bild: null } } }) };
    a.clone = () => a;
    return a;
  };
  const welt = vm.createContext({
    self, fetch, URL, Promise, Error, Response: { error: () => 'fehler' },
    caches: { open: async n => oeffne(n), keys: async () => [...lager.keys()], delete: async n => lager.delete(n) }
  });
  vm.runInContext(lies('sw.js').toString() + '\n;self.VERSION = VERSION; self.DATEIEN = DATEIEN;', welt);
  const loese = async (name, mehr = {}) => {
    let warten = null, antwort;
    handler[name]({ waitUntil: p => { warten = p; }, respondWith: p => { antwort = p; }, ...mehr });
    await warten;
    return antwort && await antwort;
  };
  return { self, loese, protokoll, lager };
}

const { VERSION, DATEIEN } = umgebung().self;
const dateien = [...DATEIEN].filter(d => d !== './');

test('alle DATEIEN existieren', () => {
  for (const d of dateien) assert.ok(existsSync(new URL(d, wurzel)), d);
});

test('jede Datei der App steht in DATEIEN', () => {
  for (const ordner of ['js', 'css', 'fonts', 'icons', 'data']) {
    for (const f of readdirSync(new URL(ordner, wurzel))) {
      if (f === 'OFL.txt') continue;
      assert.ok(dateien.includes(`${ordner}/${f}`), `${ordner}/${f} fehlt in sw.js`);
    }
  }
});

test('VERSION passt zum Inhalt', () => {
  const h = createHash('sha256');
  for (const d of dateien) {
    const b = lies(d);
    h.update(/\.(png|woff2)$/.test(d) ? b : b.toString('utf8').replaceAll('\r\n', '\n'));
  }
  const soll = h.digest('hex').slice(0, 12);
  assert.equal(VERSION, soll, `In sw.js eintragen: const VERSION = '${soll}';`);
});

test('Installation lädt alles frisch, auch Bilder, und übernimmt erst dann', async () => {
  const u = umgebung();
  await u.loese('install');
  assert.equal(u.protokoll.at(-1), 'skipWaiting');
  assert.ok(u.protokoll.includes('netz bilder/a.jpg reload'));
  assert.ok(u.lager.get(`funnyangle-${VERSION}`).has(ORIGIN + 'bilder/a.jpg'));
  assert.equal(u.protokoll.filter(p => p.startsWith('netz') && !p.endsWith('reload')).length, 0);
});

test('fehlgeschlagene Installation lässt den alten Stand aktiv', async () => {
  for (const kaputt of ['css/style.css', 'bilder/a.jpg']) {
    const u = umgebung({ kaputt, speicher: { 'funnyangle-alt': {} } });
    await assert.rejects(u.loese('install'));
    assert.ok(!u.protokoll.includes('skipWaiting'));
    assert.deepEqual([...u.lager.keys()], ['funnyangle-alt']);
  }
});

test('löscht nur eigene alte Speicher', async () => {
  const u = umgebung({ speicher: { 'funnyangle-v4': {}, 'festival-v1': {}, [`funnyangle-${VERSION}`]: {} } });
  await u.loese('activate');
  assert.deepEqual([...u.lager.keys()], ['festival-v1', `funnyangle-${VERSION}`]);
});

test('Seitenaufruf mit Parametern bekommt die App aus dem Speicher', async () => {
  const u = umgebung({ speicher: { [`funnyangle-${VERSION}`]: { [ORIGIN + 'index.html']: 'APP' } } });
  for (const pfad of ['', '?t=schanze', 'index.html?tour=alt']) {
    assert.equal(await u.loese('fetch', { request: { method: 'GET', mode: 'navigate', url: ORIGIN + pfad } }), 'APP', pfad);
  }
  assert.equal((await u.loese('fetch', { request: { method: 'GET', mode: 'navigate', url: ORIGIN + 'station.html' } })).von, ORIGIN + 'station.html');
});

test('geleerter Speicher füllt sich beim nächsten Seitenaufruf wieder', async () => {
  const u = umgebung();
  const a = await u.loese('fetch', { request: { method: 'GET', mode: 'navigate', url: ORIGIN } });
  assert.equal(a.von, ORIGIN);
  const lager = u.lager.get(`funnyangle-${VERSION}`);
  for (const d of dateien) assert.ok(lager.has(ORIGIN + d), d);
  assert.ok(!u.protokoll.includes('skipWaiting'));
});

test('misslingt das Nachfüllen, bleibt kein halber Speicher zurück', async () => {
  const u = umgebung({ kaputt: 'css/style.css' });
  assert.equal((await u.loese('fetch', { request: { method: 'GET', mode: 'navigate', url: ORIGIN } })).von, ORIGIN);
  assert.deepEqual([...u.lager.keys()], []);
});

test('fremde Adressen und andere Methoden bleiben unberührt', async () => {
  const u = umgebung();
  assert.equal(await u.loese('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://anderswo.test/x' } }), undefined);
  assert.equal(await u.loese('fetch', { request: { method: 'POST', mode: 'cors', url: ORIGIN + 'x' } }), undefined);
});

test('keine fremden Server', () => {
  for (const d of dateien.filter(d => /\.(html|css|js|json)$/.test(d))) {
    const fremd = (lies(d).toString().match(/https?:\/\/[^\s"'`)]+/g) ?? []).filter(u => !u.startsWith('https://www.google.com/maps/dir/'));
    assert.deepEqual(fremd, [], d);
  }
});
