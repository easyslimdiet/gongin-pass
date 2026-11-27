const NAME = "gongin-e7e00876c7df";
const FILES = ["./", "index.html", "game.js", "game.css", "hero.js", "logic.js", "app.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "predicted.json", "predicted_text.json", "questions.json", "typed.json", "topics.json", "config.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
