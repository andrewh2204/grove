// Grove offline support. Pages: network first, so new versions always win; the saved copy is used only offline.
// Built files, the engine and tree images: saved after the first load, then served from the device.
const PAGES = "grove-pages-v1";
const FILES = "grove-files-v2"; // bump to drop old saved copies
const KEEP = [PAGES, FILES];
const MAX_FILES = 150;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.addAll(["/", "/train", "/games", "/me"]).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (!KEEP.includes(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

// Built files have a unique name per version, so a saved copy is always right.
function isHashed(url) { return url.pathname.startsWith("/assets/"); }
// Pictures, the engine and icons keep the same name between versions: fetch fresh when online.
function isStatic(url) {
  return url.pathname.startsWith("/engine/") || /\.(webp|png|ico|svg|woff2?|webmanifest)$/.test(url.pathname);
}

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_FILES; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // sign-in, cloud save and Chess.com go straight to the network
  if (url.pathname.startsWith("/_server") || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(PAGES);
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(url.pathname, res.clone());
        return res;
      } catch {
        return (await cache.match(url.pathname)) || (await cache.match("/")) || Response.error();
      }
    })());
    return;
  }

  if (isStatic(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(FILES);
      try {
        const res = await fetch(req);
        if (res.ok && res.type === "basic") { await cache.put(req, res.clone()); void trim(cache); }
        return res;
      } catch {
        return (await cache.match(req)) || Response.error();
      }
    })());
    return;
  }

  if (isHashed(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(FILES);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === "basic") { await cache.put(req, res.clone()); void trim(cache); }
      return res;
    })());
  }
});
