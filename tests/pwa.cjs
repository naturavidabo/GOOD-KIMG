const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 let badBuild=false,versionUnavailable=false;
 const root=path.resolve('.');
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost'),base='/GOOD-KIMG/';
  if(versionUnavailable&&u.pathname===base+'version.json'){res.writeHead(503);return res.end('No network');}
  if(!u.pathname.startsWith(base)){res.writeHead(404);return res.end();}
  const file=path.resolve(root,u.pathname.slice(base.length)||'index.html');
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.png')?'image/png':file.endsWith('.jpg')?'image/jpeg':'application/json');
  if(badBuild&&file.endsWith('/sw.js'))return res.end(fs.readFileSync(file,'utf8').replace('v0940-r1-shell','v0935-bad-shell').replace('2026-12-31-v0940-r1','2026-12-30-v0935-bad'));
  res.end(fs.readFileSync(file));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:360,height:640}});
  await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await ctx.newPage();await page.goto(origin+'/GOOD-KIMG/');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:15000});
  await page.evaluate(async()=>{await storageReadyV097;await putRecord('settings',{id:'pwa-test-marker',value:'keep'});});
  const keys=await page.evaluate(()=>caches.keys());assert(keys.includes('good-king-v0940-r1-shell'));
  // Candidate with mismatched release metadata must never become active.
  badBuild=true;
  const state=await page.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready;
    await r.update();
    if(r.installing)await new Promise((resolve,reject)=>{const w=r.installing;const timer=setTimeout(()=>reject(Error('timeout')),10000);const f=()=>{if(w.state==='redundant'||w.state==='installed'){clearTimeout(timer);resolve();}};w.addEventListener('statechange',f);f();});
    return {waiting:!!r.waiting,controller:!!navigator.serviceWorker.controller};
  });
  assert.equal(state.waiting,false);assert(state.controller);badBuild=false;
  versionUnavailable=true;await ctx.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
  await page.evaluate(()=>storageReadyV097);assert.equal(await page.title(),'Good King V0.9.40');
  const result=await page.evaluate(async()=>{let unavailable=false;try{const r=await fetch('./version.json?t='+Date.now());unavailable=!r.ok;}catch(e){unavailable=true;}return {value:(await getRecord('settings','pwa-test-marker')).value,unavailable};});
  assert.deepEqual(result,{value:'keep',unavailable:true});console.log('OK PWA: subdirectory, atomic install, rejected mismatched build, offline shell, preserved IndexedDB, truthful version check.');
  await page.goto(origin+'/GOOD-KIMG/printer-help.html');assert.match(await page.locator('h1').textContent(),/No se pudo abrir/);
  // Simulate storage pressure: delete only this shell cache, preserve local records.
  versionUnavailable=false;await ctx.setOffline(false);
  await page.evaluate(()=>caches.delete('good-king-v0940-r1-shell'));
  await page.goto(origin+'/GOOD-KIMG/');
  await page.evaluate(()=>storageReadyV097);
  assert.equal(await page.title(),'Good King V0.9.40');
  assert.equal(await page.evaluate(async()=>(await getRecord('settings','pwa-test-marker')).value),'keep');
  assert.equal(await page.locator('#searchInput').count(),0);
  await page.goto(origin+'/GOOD-KIMG/acceso.html');await page.evaluate(()=>storageReadyV097);
  assert.equal(await page.title(),'Good King V0.9.40');
  assert.equal(await page.evaluate(async()=>(await getRecord('settings','pwa-test-marker')).value),'keep');
  console.log('OK lost shell: network fallback and alternate entrance both preserve IndexedDB.');
  await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
