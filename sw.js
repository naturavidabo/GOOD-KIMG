/* Good King 0.9.47: one complete version per active worker. */
const VERSION='0.9.47';
const BUILD='2026-12-31-v0947-r1';
const CACHE_PREFIX='good-king-';
const CACHE_NAME=CACHE_PREFIX+'v0947-r1-shell';
const IMAGE_CACHE_NAME='good-king-v0913-product-images';
const LEGACY_IMAGE_CACHE='good-king-v097-product-images';
const IMAGE_LIMIT=8;
const PRODUCT_IMAGE_HOSTS=new Set(['www.coca-cola.com','images.pexels.com','www.jugosbolivianos.com.bo']);
const LOCAL_SHELL=['./index.html','./printer-help.html','./printer-setup.html','./printer-flow.html','./receiver-download.html','./styles.css?v=0.9.47','./v094.css?v=0.9.47','./v095.css?v=0.9.47','./compat.css?v=0.9.47','./config.js?v=0.9.47','./good-king.compat.js?v=0.9.47','./manifest.webmanifest?v=0.9.47','./version.json','./assets/logo.jpg','./assets/products/coca-mini.jpg','./assets/products/coca-peque.jpg','./assets/products/salchicha.jpg','./assets/products/huevo.jpg','./assets/products/pollo-pierna.jpg','./assets/products/cuarto-pierna-contra.jpg','./assets/products/pollo-contra.jpg','./assets/products/pollo-pecho.jpg','./assets/products/pollo-ala.jpg','./assets/products/lomo-ref.jpg','./assets/products/salchipapa.jpg','./assets/products/hamb-simple.jpg','./assets/products/salchicarne.jpg','./assets/products/hamb-double.jpg','./assets/products/cuarto-pecho.jpg','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable-512.png','./assets/apple-touch-icon.png','./assets/favicon-64.png'];
const absolute=p=>new URL(p,self.registration.scope).href;
const SHELL_URLS=new Set(LOCAL_SHELL.map(absolute));
const COMPLETE=absolute('./__shell_complete__');
async function installAtomically(){
  // Free only disposable network photo cache before downloading an atomic new shell.
  // Opaque cross-origin responses carry substantial browser quota padding.
  await caches.delete(LEGACY_IMAGE_CACHE).catch(()=>{});
  const c=await caches.open(CACHE_NAME);
  try {
    for(const p of LOCAL_SHELL){
      const q=new Request(absolute(p),{cache:'reload'}),r=await fetch(q);
      if(!r.ok)throw new Error('Recurso no disponible: '+p);
      if(p==='./index.html'&&!(await r.clone().text()).includes('good-king.compat.js?v='+VERSION))throw new Error('HTML de otra versión');
      if(p==='./version.json'&&(await r.clone().json()).build!==BUILD)throw new Error('Metadatos de otra compilación');
      if(p.indexOf('./good-king.compat.js?')===0&&!(await r.clone().text()).includes('Good King build '+VERSION))throw new Error('Código de otra versión');
      if(p.indexOf('./config.js?')===0&&!(await r.clone().text()).includes("configVersion: '"+VERSION+"'"))throw new Error('Configuración de otra versión');
      await c.put(q,r);
    }
    await c.put(COMPLETE,new Response(BUILD));
  }catch(e){await caches.delete(CACHE_NAME);throw e;}
}
async function trimImages(c){
  const keys=await c.keys();
  for(const q of keys.slice(0,Math.max(0,keys.length-IMAGE_LIMIT)))await c.delete(q);
}
self.addEventListener('install',e=>e.waitUntil(installAtomically()));
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE_NAME);
  if(!await c.match(COMPLETE))throw new Error('Compilación incompleta');
  // Do not clear IndexedDB, localStorage or caches unrelated to Good King.
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME&&k!==IMAGE_CACHE_NAME).map(k=>caches.delete(k)));
  await trimImages(await caches.open(IMAGE_CACHE_NAME)).catch(()=>{});
  await self.clients.claim();
})()));
async function shellResponse(q,navigation){
  // Low-storage devices may evict the shell while leaving the worker installed.
  // Do not convert a recoverable cache miss into Chrome's network error page.
  try{const c=await caches.open(CACHE_NAME),r=await c.match(q);if(r){
    if(!navigation)return r;
    const required=LOCAL_SHELL.filter(p=>/\.(css|js)\?/.test(p));
    if((await Promise.all(required.map(p=>c.match(absolute(p))))).every(Boolean))return r;
  }}catch(_){}
  return fetch(q,{cache:'reload'});
}
async function productImageCache(q){
  const c=await caches.open(IMAGE_CACHE_NAME),cached=await c.match(q);
  if(cached)return cached; // no background re-download on every tap
  try{
    const r=await fetch(q);
    if(r.ok&&r.type!=='opaque'&&Number(r.headers.get('content-length')||0)>0&&Number(r.headers.get('content-length'))<=250000){
      try{await c.put(q,r.clone());await trimImages(c);}catch(_){}
    }
    return r;
  }catch(_){return Response.error();}
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==self.location.origin){
    if(e.request.destination==='image'&&PRODUCT_IMAGE_HOSTS.has(u.hostname))e.respondWith(productImageCache(e.request));
    return;
  }
  if(!u.href.startsWith(self.registration.scope))return;
  // Version checks always contact the server; offline must not appear up-to-date.
  if(u.pathname===new URL(absolute('./version.json')).pathname){e.respondWith(fetch(e.request,{cache:'no-store'}));return;}
  // Keep app HTML and its versioned JS/CSS together until the operator accepts an update.
  if(e.request.mode==='navigate'&&(u.pathname===new URL(absolute('./')).pathname||u.pathname===new URL(absolute('./index.html')).pathname)){
    e.respondWith(shellResponse(absolute('./index.html'),true));return;
  }
  if(SHELL_URLS.has(u.href))e.respondWith(shellResponse(e.request));
});

