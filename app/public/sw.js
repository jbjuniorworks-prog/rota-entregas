const VERSAO = 'rota-v2';
const BIBLIOTECAS = 'bibliotecas-v1';
// Os pedaços do mapa já vistos (31/12, tablet: fechar e abrir o app sem sinal deixava o mapa todo cinza, 12 de 12
// pedaços, com os pinos por cima). Guarda só o que ele viu: baixar a cidade adiantado a regra do OpenStreetMap proíbe.
const MAPA = 'mapa-v1';
const MAPA_MAXIMO = 2000;
// com sinal fraco, quanto esperar a rede antes de mostrar o pedaço guardado
const MAPA_ESPERA_MS = 3000;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(['./', './index.html', './manifest.webmanifest'])));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
  const manter = [VERSAO, BIBLIOTECAS, MAPA, 'compartilhado'];
  for (const nome of await caches.keys()) if (!manter.includes(nome)) await caches.delete(nome);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/compartilhar')) {
    e.respondWith(receber(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  // a versão publicada vem sempre da rede: a guardada diria que não há nada novo
  if (url.pathname.endsWith('/versao.json')) return;
  if (url.origin === 'https://tile.openstreetmap.org') {
    e.respondWith(pedacoDoMapa(e.request));
    return;
  }
  if (url.origin !== location.origin) {
    if (!/^https:\/\/(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|tessdata\.projectnaptha\.com)$/.test(url.origin)) return;
    e.respondWith(
      caches.match(e.request).then(guardado => guardado || fetch(e.request).then(r => {
        const copia = r.clone();
        caches.open(BIBLIOTECAS).then(c => c.put(e.request, copia));
        return r;
      }))
    );
    return;
  }
  // o arquivo de endereços do IBGE tem versão no nome: uma vez guardado, nunca mais baixa
  if (/\/assets\/[^/]+-[A-Za-z0-9_-]{8,}\.(js|css|woff2?)$/.test(url.pathname) || /\/[a-z][a-z-]*-v\d+\.bin$/.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(guardado => guardado || fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(VERSAO).then(c => c.put(e.request, copia));
      return r;
    })));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then(r => { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); return r; })
      .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html')))
  );
});

// A rede primeiro, como sem o guardado: o servidor manda conferir antes de usar (no-cache). O guardado entra quando
// a rede falha ou demora mais que MAPA_ESPERA_MS (o 4G sem dados continua "online" e não responde).
let guardadosDesdeAPoda = 0;
async function pedacoDoMapa(req) {
  const cache = await caches.open(MAPA);
  const rede = fetch(req).then(r => {
    // só a resposta com CORS (o mapa pede com crossOrigin): a opaca ocupa megabytes na cota do navegador
    if (r.ok && r.type !== 'opaque') {
      cache.put(req.url, r.clone()).then(() => { if (++guardadosDesdeAPoda >= 100) { guardadosDesdeAPoda = 0; return podarMapa(cache); } }).catch(() => {});
    }
    return r;
  });
  const guardado = await cache.match(req.url);
  if (!guardado) return rede;
  return Promise.race([
    rede.then(r => r.ok ? r : guardado, () => guardado),
    new Promise(ok => setTimeout(() => ok(guardado), MAPA_ESPERA_MS)),
  ]);
}

// os mais antigos saem primeiro: as chaves vêm na ordem em que foram guardadas
async function podarMapa(cache) {
  const chaves = await cache.keys();
  for (const k of chaves.slice(0, Math.max(0, chaves.length - MAPA_MAXIMO))) await cache.delete(k);
}

async function receber(req) {
  const dados = await req.formData();
  await caches.delete('compartilhado');
  const cache = await caches.open('compartilhado');
  let i = 0;
  for (const f of dados.getAll('imagens')) {
    if (f && f.size) await cache.put(`./compartilhado/img${i++}`, new Response(f));
  }
  const texto = [dados.get('title'), dados.get('text'), dados.get('url')].filter(Boolean).join('\n');
  if (texto) await cache.put('./compartilhado/texto', new Response(texto));
  return Response.redirect(new URL('./?compartilhado=1', self.registration.scope).href, 303);
}
