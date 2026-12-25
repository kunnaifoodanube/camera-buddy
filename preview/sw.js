/* Camera Buddy service worker: lets the app be installed and opened from the home screen.
   Network first (so students always get the newest version), cached copy only when offline or slow.
   Only the app's own files are cached — never the user's photos. */
const CACHE = "camera-buddy-preview-v101"; // v1.0.1 opens fast on slow networks, AI calls never hang
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // Puter, fonts etc. go straight to the network
  const nav = e.request.mode === "navigate";
  // v1.0.1 (tester feedback 11 and 16 Dec: the app froze on open): the page always asks the server for a fresh copy
  // (no stale browser cache after an update), but if the network has not answered in 6 seconds and a copy is saved,
  // the saved copy opens right away; the fresh one is stored for the next open.
  const net = fetch(e.request, nav ? { cache: "no-cache" } : {}).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(nav ? "./index.html" : e.request, copy)); } return r; });
  const saved = () => caches.match(nav ? "./index.html" : e.request).then((m) => m || caches.match("./index.html"));
  if (!nav) { e.respondWith(net.catch(saved)); return; }
  e.respondWith(new Promise((res) => {
    let done = false;
    const t = setTimeout(() => { saved().then((m) => { if (m && !done) { done = true; res(m); } }); }, 6000);
    net.then((r) => { if (!done) { done = true; clearTimeout(t); res(r); } })
      .catch(() => { clearTimeout(t); saved().then((m) => { if (!done) { done = true; res(m || Response.error()); } }); });
  }));
});
