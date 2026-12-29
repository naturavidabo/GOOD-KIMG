const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
(async()=>{
 const root=path.resolve('.'),base='/GOOD-KIMG/';
 const previous=process.env.GK_PREVIOUS_REF||'HEAD^';
 const old=new Map();
 const oldVersion=JSON.parse(execFileSync('git',['show',previous+':version.json'],{encoding:'utf8'})).version;
 assert.equal(oldVersion,'0.9.24');
 let release=false;
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(!u.pathname.startsWith(base)){res.writeHead(404);return res.end();}
  const name=u.pathname.slice(base.length)||'index.html',file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.png')?'image/png':file.endsWith('.jpg')?'image/jpeg':'application/json');
  if(!release){
    try{if(!old.has(name))old.set(name,execFileSync('git',['show',previous+':'+name],{maxBuffer:8*1024*1024}));return res.end(old.get(name));}
    catch(e){res.writeHead(404);return res.end();}
  }
  res.end(fs.readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:360,height:640}});
  await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await ctx.newPage();await page.goto(origin+base);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:15000});
  await page.evaluate(async()=>{await storageReadyV097;await putRecord('settings',{id:'upgrade-marker',value:'preserved'});await putRecord('sales',{id:'trial-sale',date:'2026-12-29',orderNumber:27,createdAt:'2026-12-29T15:23:04.403Z'});await putRecord('cashSessions',{id:'trial-cash',date:'2026-12-29',openedAt:'2026-12-29T04:14:08.894Z'});await putRecord('syncQueue',{id:'trial-queue',entity:'sales',entityId:'trial-sale',status:'pending',createdAt:'2026-12-29T15:23:04.403Z'});await putRecord('settings',{id:'order-counter-2026-12-29',value:27});await putRecord('syncQueue',{id:'upgrade-pending',entity:'sales',entityId:'marker',status:'pending',createdAt:'2026-12-29T16:00:00Z'});const photos=await caches.open('good-king-v097-product-images');await photos.put('./fake-photo.jpg',new Response('photo')); cart=[{id:'unsaved',name:'Prueba',price:10,qty:1}];});
  assert.equal(await page.title(),'Good King V0.9.24');
  await page.waitForFunction(()=>!!swRegistration);
  await page.waitForTimeout(3000);
  release=true;
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update();});
  for(let i=0;i<80;i++){if(await page.evaluate(async()=>!!(await navigator.serviceWorker.ready).waiting))break;await page.waitForTimeout(250);}
  assert.equal(await page.evaluate(async()=>!!(await navigator.serviceWorker.ready).waiting),true);
  await page.evaluate(async()=>{await applyAppUpdate();});
  assert.equal(await page.title(),'Good King V0.9.24');
  assert.equal(await page.evaluate(()=>cart.length),1);
  await page.evaluate(async()=>{cart=[];await applyAppUpdate();});
  await page.waitForFunction(()=>document.title==='Good King V0.9.25',{},{timeout:20000});
  await page.evaluate(()=>storageReadyV097);assert.equal(await page.evaluate(async()=>(await getRecord('settings','upgrade-marker')).value),'preserved');assert.equal(await page.evaluate(async()=>(await getRecord('syncQueue','upgrade-pending')).status),'pending');assert.equal(await page.evaluate(async()=>Boolean(await getRecord('sales','trial-sale'))),false);assert.equal(await page.evaluate(async()=>Boolean(await getRecord('cashSessions','trial-cash'))),false);assert.equal(await page.evaluate(async()=>Boolean(await getRecord('syncQueue','trial-queue'))),false);assert.equal(await page.evaluate(async()=>Boolean(await getRecord('settings','order-counter-2026-12-29'))),false);assert(!(await page.evaluate(()=>caches.keys())).includes('good-king-v097-product-images'));
  console.log('OK upgrade 0.9.24 → 0.9.25: pedido en curso bloquea actualización; activación aceptada conserva IndexedDB.');
  await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
