// Service Worker do painel Extreme Wind — Logística & Frotas
// Estrategia: "network-first" para as paginas HTML (sempre tenta buscar a versao
// mais recente, ja que os dashboards sao atualizados diariamente), com fallback
// pro cache quando estiver offline. Para imagens/assets estaticos, usa cache-first
// (nao mudam com frequencia).

// Bump este numero (v2 -> v3 -> v4...) sempre que o menu/estrutura do
// index.html mudar de forma relevante -- forca todo cliente que ja tinha o
// app/site aberto a descartar o cache antigo e buscar tudo de novo na
// proxima visita, em vez de ficar preso numa versao antiga do menu.
// v7 (23/11/2026): descarta data.json antigo preso no cache (ex.: calibracao/data.json).
// v8 (27/11/2026): tema unico (ew-tema.css/js) - css/js tambem network-first.
// v9 (02/12/2026): Reuniao Diaria presa em "Carregando frota/envios". O SW interceptava a leitura de
//   dashboard-frota/envios "?_=<horario>" no ramo cache-first e guardava UMA COPIA NOVA a cada leitura
//   (o "?_=" muda sempre), o mesmo com Apps Script/gviz de outros dominios. Agora: outro dominio e URL
//   com "_=" ou "v=" (cache-buster) passam direto pela rede, sem SW; .html buscado por fetch() e
//   network-first. v9 apaga o cache inchado.
const CACHE_NAME = "extreme-wind-v10";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./dashboard-nossas-demandas.html",
  "./dashboard-resumo-equipes.html",
  "./dashboard-frota-manutencao.html",
  "./dashboard-boletos.html",
  "./dashboard-combustivel.html",
  "./dashboard-envios-logisticos.html",
  "./manifest.json",
  "./ew-tema.css",
  "./ew-tema.js",
  "./ew-tema-externo.js",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/logo-extreme-wind-white.png",
  "./assets/logo-extreme-wind-color.png",
  "./assets/icone-helice-white.png",
  "./assets/icone-helice-color.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: "no-store" }).then((res) => cache.put(url, res)).catch(() => {})
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Outro dominio (Apps Script, gviz, Google Maps...) e leitura com cache-buster: rede pura, sem passar pelo SW.
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has("_") || url.searchParams.has("v")) return;

  // ATENCAO: a linha "const isHTML = ..." abaixo e ancora do login/aplicar_login_site.py -- nao alterar o texto dela.
  const isHTML = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
  const isHtmlFetch = /\.html$/.test(url.pathname);   // .html buscado por fetch() (ex.: Reuniao Diaria lendo Frota/Envios)

  // .json (dados dos dashboards, ex.: calibracao/data.json) tambem e network-first: nunca servir dado velho do cache.
  const isJSON = /\.(json|css|js)$/.test(url.pathname);

  if (isHTML || isJSON || isHtmlFetch) {
    // network-first: dados de hoje em primeiro lugar, cache so como reserva offline
    event.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || (isJSON ? Response.error() : caches.match("./index.html"))))
    );
  } else {
    // cache-first pra imagens/estaticos
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      }).catch(() => cached))
    );
  }
});
