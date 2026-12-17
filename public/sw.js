// Only static files belonging to this release. Never cache API, auth or member data.
const version='pelotas03-__RELEASE__';
const shell=['/','/portal.js','/portal.css','/icon-192.png','/icon-512.png','/brasao.svg','/manrope.woff2','/portal.webmanifest','/favicon.svg'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload'})));
})()));
self.addEventListener('message',e=>{if(e.data==='update03')e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim();
  await Promise.all((await caches.keys()).filter(k=>k.startsWith('pelotas03-')&&k!==version).map(k=>caches.delete(k)));
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!shell.includes(u.pathname)||u.search)return;
  e.respondWith((async()=>{
    const cache=await caches.open(version);
    return (await cache.match(u.pathname))||fetch(e.request);
  })());
});
self.addEventListener('push',e=>{
  let m;
  try{m=e.data?.json()}catch{}
  const custom=typeof m?.title==='string'&&typeof m?.text==='string'&&typeof m?.id==='string';
  e.waitUntil(self.registration.showNotification(custom?m.title:'Capítulo Pelotas nº 03',{
    body:custom?m.text:'Há lembretes para ti. Abre o portal para consultar.',icon:'/icon-192.png',tag:custom?'notice-'+m.id:'pelotas03-diario'
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    for(const client of await self.clients.matchAll({type:'window'})){
      if(new URL(client.url).origin===self.location.origin){await client.focus();client.postMessage('alerts03');return}
    }
    await self.clients.openWindow('/#avisos');
  })());
});
