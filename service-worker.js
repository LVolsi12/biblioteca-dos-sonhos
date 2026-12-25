// Service Worker da Biblioteca dos Sonhos.
// Ao publicar qualquer mudança em HTML, CSS, JS, ícones ou manifest, aumente VERSION.
const VERSION = 'v2';

const PREFIX = 'biblioteca-dos-sonhos-';
const CACHE = PREFIX + VERSION;
const CATALOG_TIMEOUT = 4000;

const SHELL = [
  './',
  './manifest.json',
  './css/fonts.css',
  './css/tokens.css',
  './css/base.css',
  './css/components.css',
  './css/screens.css',
  './js/app.js',
  './js/ui.js',
  './js/router.js',
  './js/storage.js',
  './js/player.js',
  './js/player-screen.js',
  './js/library.js',
  './js/install.js',
  './data/stories.json',
  './assets/fonts/alegreya.woff2',
  './assets/fonts/alegreya-italic.woff2',
  './assets/illustrations/fleuron.svg',
  './assets/icons/logo.svg',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
];

const absolute = (path) => new URL(path, self.registration.scope).href;
const INDEX = absolute('./');
const CATALOG = absolute('./data/stories.json');
const AUDIO_FILE = /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // "reload" ignora o cache HTTP, para nunca guardar uma versão antiga.
    await cache.addAll(SHELL.map((path) => new Request(absolute(path), { cache: 'reload' })));
    // As capas vêm do catálogo: um volume novo não exige editar este arquivo.
    try {
      const { stories } = await (await cache.match(CATALOG)).json();
      const covers = stories.flatMap((story) => [story.cover, story.playerArt, story.lockScreenCover]).filter(Boolean);
      await Promise.allSettled(covers.map((path) => cache.add(absolute(path))));
    } catch {
      // Uma capa ausente não impede a instalação.
    }
  })());
  // Sem skipWaiting() de propósito: a versão nova só assume quando a aplicação for fechada
  // e aberta de novo, e nunca durante uma história.
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // O domínio github.io é compartilhado entre repositórios: só apaga os caches deste projeto.
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Áudio nunca passa por aqui: vai direto ao servidor, com os cabeçalhos Range intactos.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.headers.has('range') || request.destination === 'audio' || AUDIO_FILE.test(url.pathname)) return;

  if (request.mode === 'navigate') event.respondWith(cacheFirst(INDEX, request));
  else if (url.href === CATALOG) event.respondWith(catalog(request));
  else if (request.destination === 'image') event.respondWith(refreshInBackground(event));
  else event.respondWith(cacheFirst(request, request));
});

async function cacheFirst(key, request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(key)) ?? fetch(request);
}

/** Catálogo: rede primeiro, para mostrar volumes novos; cópia guardada se a rede falhar ou demorar. */
async function catalog(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(CATALOG);
  const network = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok) await cache.put(CATALOG, response.clone());
    else if (saved) return saved;
    return response;
  });
  if (!saved) return network;
  const timeout = new Promise((resolve) => setTimeout(resolve, CATALOG_TIMEOUT, saved));
  return Promise.race([network, timeout]).catch(() => saved);
}

/** Capas: mostra a cópia guardada e a renova em segundo plano. */
async function refreshInBackground(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(event.request);
  const network = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {}));
  return saved;
}
