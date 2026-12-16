self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>new Response('<meta charset=utf-8><h2>Capítulo Pelotas nº 03</h2><p>Conecte-se para consultar os dados do Capítulo.</p><a href="/">Tentar novamente</a>',{headers:{'Content-Type':'text/html'}})))})
