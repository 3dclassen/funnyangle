// Hält die ganze App auf dem Gerät. VERSION ist die Prüfsumme der Dateien: npm test nennt den richtigen Wert.
const VERSION = '393b91a4be87';
const DATEIEN = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'css/style.css',
  'fonts/instrument-sans.woff2',
  'data/touren.json',
  'js/app.js',
  'js/ansicht.js',
  'js/speicher.js',
  'js/stand.js',
  'js/wege.js'
];
const EIGENE = 'funnyangle-';
const LAGER = EIGENE + VERSION;

async function hole(lager, pfad) {
  const antwort = await fetch(pfad, { cache: 'reload' });
  if (!antwort.ok) throw new Error(`${pfad}: ${antwort.status}`);
  await lager.put(pfad, antwort.clone());
  return antwort;
}

async function installiere() {
  const lager = await caches.open(LAGER);
  try {
    await Promise.all(DATEIEN.map(d => hole(lager, d)));
    const { orte } = await (await lager.match('data/touren.json')).clone().json();
    await Promise.all(Object.values(orte).filter(o => o.bild).map(o => hole(lager, o.bild)));
  } catch (fehler) {
    await caches.delete(LAGER);
    throw fehler;
  }
  await self.skipWaiting();
}

async function raeumeAuf() {
  const namen = await caches.keys();
  await Promise.all(namen.filter(n => n.startsWith(EIGENE) && n !== LAGER).map(n => caches.delete(n)));
  await self.clients.claim();
}

async function antworte(anfrage) {
  const start = new URL('./', self.registration.scope).pathname;
  const pfad = new URL(anfrage.url).pathname;
  const istApp = anfrage.mode === 'navigate' && (pfad === start || pfad === start + 'index.html');
  const lager = await caches.open(LAGER);
  return await lager.match(istApp ? 'index.html' : anfrage) ?? fetch(anfrage);
}

self.addEventListener('install', e => e.waitUntil(installiere()));
self.addEventListener('activate', e => e.waitUntil(raeumeAuf()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(antworte(e.request));
});
