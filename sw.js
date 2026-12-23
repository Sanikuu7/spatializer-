/* Service worker de Space Sounds: guarda la app para abrirla sin conexión.
   Sube VERSION cuando publiques cambios para avisar a los usuarios de la nueva versión. */
const VERSION='sl-v47';
const SHELL=[
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];
const PRECACHE_OPTIONAL=[
  './hrir-orbit.json',
  './hrir-orbitmax.json'
];
const CDN_HOSTS=new Set(['cdn.jsdelivr.net','unpkg.com']);

self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(VERSION);
    await c.addAll(SHELL);
    await Promise.allSettled(PRECACHE_OPTIONAL.map(async u=>{
      const res=await fetch(u);
      if(res&&res.ok)await c.put(u,res);
    }));
  })());
});

self.addEventListener('message',e=>{
  if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const u=new URL(r.url);
  const sameOrigin=u.origin===location.origin;
  const isCdn=CDN_HOSTS.has(u.hostname);
  if(!sameOrigin&&!isCdn)return;

  e.respondWith(caches.open(VERSION).then(async c=>{
    const hit=await c.match(r,{ignoreSearch:sameOrigin});
    const net=fetch(r).then(res=>{
      if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone());
      return res;
    }).catch(()=>null);
    if(hit){e.waitUntil(net);return hit;}
    const res=await net;
    if(res)return res;
    if(sameOrigin&&r.mode==='navigate')return (await c.match('./index.html'))||Response.error();
    return Response.error();
  }));
});
