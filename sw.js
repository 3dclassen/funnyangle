// Hält die ganze App auf dem Gerät. VERSION ist die Prüfsumme der Dateien: npm test nennt den richtigen Wert.
const VERSION = 'aee599a27e04';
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
  'data/stadtplan.svg',
  'data/touren.json',
  'js/app.js',
  'js/ansicht.js',
  'js/gedaechtnis.js',
  'js/plan.js',
  'js/vorlesen.js',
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

async function fuelle() {
  const lager = await caches.open(LAGER);
  try {
    await Promise.all(DATEIEN.map(d => hole(lager, d)));
    const { orte } = await (await lager.match('data/touren.json')).clone().json();
    await Promise.all(Object.values(orte).filter(o => o.bild).map(o => hole(lager, o.bild)));
  } catch (fehler) {
    await caches.delete(LAGER);
    throw fehler;
  }
}

async function installiere() {
  await fuelle();
  await self.skipWaiting();
}

// Andere Apps unter derselben Adresse können unseren Speicher löschen. Dann beim nächsten Besuch neu füllen.
async function fuelleNach() {
  const lager = await caches.open(LAGER);
  if (!await lager.match('index.html')) await fuelle().catch(() => {});
}

function istApp(anfrage) {
  const start = new URL('./', self.registration.scope).pathname;
  return anfrage.mode === 'navigate' && [start, start + 'index.html'].includes(new URL(anfrage.url).pathname);
}

async function raeumeAuf() {
  const namen = await caches.keys();
  await Promise.all(namen.filter(n => n.startsWith(EIGENE) && n !== LAGER).map(n => caches.delete(n)));
  await self.clients.claim();
}

async function antworte(anfrage) {
  const lager = await caches.open(LAGER);
  return await lager.match(istApp(anfrage) ? 'index.html' : anfrage) ?? fetch(anfrage);
}

self.addEventListener('install', e => e.waitUntil(installiere()));
self.addEventListener('activate', e => e.waitUntil(raeumeAuf()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(antworte(e.request));
  if (istApp(e.request)) e.waitUntil(fuelleNach());
});
