// يحفظ واجهة اللوحة لتفتح بسرعة وبلا إنترنت (البيانات تحتاج اتصالاً)
var V = "mc-panel-18.0.0", FILES = ["./", "index.html", "app.js", "files.js", "lib/oman-cities.js", "lib/prayertimes.js", "lib/templates.js", "lib/fatwa.js", "lib/contentfiles.js", "lib/pubsync.js", "config.js", "style.css", "kufi-arabic.woff2", "icon-192.png", "icon-512.png", "icon.svg", "manifest.webmanifest"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); })); self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V; }).map(function (x) { return caches.delete(x); })); })); self.clients.claim(); });
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) { var c = r.clone(); caches.open(V).then(function (x) { x.put(e.request, c); }); return r; }).catch(function () { return caches.match(e.request); }));
});
