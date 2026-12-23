// Deve corrispondere al ?v= di styles.css e app.js in index.html
const VERSION = 8;
const CACHE = `stringlog-v${VERSION}`;
const NETWORK_TIMEOUT = 2000;
const ASSETS = [
  "./",
  "./index.html",
  `./styles.css?v=${VERSION}`,
  `./app.js?v=${VERSION}`,
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  // cache: "reload" scarica i file dal server, senza riusare copie vecchie della cache del browser
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll(ASSETS.map(url => new Request(url, { cache: "reload" })))
  ));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Salva in cache solo risposte valide: niente pagine d'errore o di login del Wi-Fi
function fromNetwork(request, cacheKey){
  return fetch(request).then(response => {
    if(response.ok && !response.redirected){
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(cacheKey, copy));
    }
    return response;
  });
}

// Prima la rete, così gli aggiornamenti arrivano subito. Se la rete è lenta
// (es. poco campo al circolo) dopo qualche secondo usa la copia salvata.
function networkFirst(request, cacheKey){
  const network = fromNetwork(request, cacheKey);
  const slow = new Promise(resolve => setTimeout(resolve, NETWORK_TIMEOUT))
    .then(() => caches.match(cacheKey))
    .then(cached => cached || network);
  return Promise.race([network, slow])
    .catch(() => caches.match(cacheKey));
}

self.addEventListener("fetch", event => {
  if(event.request.method !== "GET") return;
  if(new URL(event.request.url).origin !== self.location.origin) return;

  const cacheKey = event.request.mode === "navigate" ? "./index.html" : event.request;
  event.respondWith(networkFirst(event.request, cacheKey));
});
