/* Caminhando na Palavra · funciona sem internet e se atualiza sozinho */
const VERSAO = "caminhando-v1";
const ARQUIVOS = ["./", "./index.html", "./manifest.webmanifest", "./icone-192.png", "./icone-512.png", "./icone-mascara-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== "caminhando-fontes").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function comPrazo(p, ms) { return new Promise((ok, erro) => { const t = setTimeout(() => erro(new Error("prazo")), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); erro(e); }); }); }

self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  /* fontes do Google: usa a cópia guardada e atualiza por trás */
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    ev.respondWith(caches.open("caminhando-fontes").then(async c => {
      const guardada = await c.match(req);
      const rede = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => guardada);
      return guardada || rede;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  /* páginas: sempre tenta a versão mais nova; sem internet, usa a guardada */
  if (req.mode === "navigate") {
    ev.respondWith(comPrazo(fetch(req, { cache: "no-cache" }), 5000)
      .then(r => { const copia = r.clone(); caches.open(VERSAO).then(c => c.put("./index.html", copia)); return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }

  /* demais arquivos: guardados, com atualização por trás */
  ev.respondWith(caches.match(req).then(guardada => {
    const rede = fetch(req).then(r => { if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); } return r; }).catch(() => guardada);
    return guardada || rede;
  }));
});
