const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.'),server=http.createServer((req,res)=>{
   let p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(p===root)p=path.join(root,'index.html');
   if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}
   res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{for(const profile of [{width:360,height:640},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport:profile,serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(800);
  await page.evaluate(async()=>{
    authContext={userId:'test',businessId:'test',role:'helper',displayName:'Prueba',offline:false};hideAuthGate();
    await putRecord('syncQueue',{id:'notice-test',entity:'sales',entityId:'notice-sale',status:'pending',createdAt:nowIso(),attempts:0});
    cloudHealthV092={state:'healthy',failures:0};await refreshStatus();
  });
  const menu=page.locator('#menuBtn'),notice=page.locator('#gkSyncNotice');
  assert(!(await menu.evaluate(e=>e.classList.contains('gk-sync-alert'))),'normal pending must not warn');
  await menu.click();assert(!(await notice.isVisible()));
  await page.evaluate(async()=>{const row=await getRecord('syncQueue','notice-test');row.status='error';row.attempts=1;await putRecord('syncQueue',row);await refreshStatus();});
  await page.locator('#gkSyncNotice').waitFor({state:'visible'});
  assert.match(await page.locator('#gkSyncTitle').textContent(),/en reintento/);
  assert(await menu.evaluate(e=>e.classList.contains('gk-sync-alert')));
  const box=await notice.boundingBox(),head=await page.locator('.side-header').boundingBox();assert(box.y>=head.y+head.height-1&&box.y+box.height<profile.height);
  assert(await page.locator('#gkSyncRetry').isVisible());
  // Mock only remote retry; actual UI and DB remain real and local.
  await page.evaluate(()=>{probeCloudHealthV092=async()=>{};syncPendingRecords=async()=>{const r=await getRecord('syncQueue','notice-test');r.status='synced';await putRecord('syncQueue',r);return {checked:true,synced:1,failed:0,blocked:0};};});
  await page.locator('#gkSyncRetry').click();await notice.waitFor({state:'hidden'});assert(!(await menu.evaluate(e=>e.classList.contains('gk-sync-alert'))));
  await page.evaluate(async()=>{const r=await getRecord('syncQueue','notice-test');r.status='blocked';await putRecord('syncQueue',r);await refreshStatus();});
  assert.match(await page.locator('#gkSyncTitle').textContent(),/bloqueado/);
  await page.evaluate(async()=>{const r=await getRecord('syncQueue','notice-test');r.status='pending';r.createdAt=new Date(Date.now()-11*60*1000).toISOString();await putRecord('syncQueue',r);await refreshStatus();});
  assert.match(await page.locator('#gkSyncTitle').textContent(),/demorada/);
  assert.equal(await page.evaluate(()=>syncNoticeStateV0910({queue:[{entity:'productCatalog',status:'pending',createdAt:new Date(Date.now()-11*60*1000).toISOString()}],online:true,signedIn:true,role:'helper',enabled:true,now:Date.now()}).retry),false);
  await page.evaluate(async()=>{const r=await getRecord('syncQueue','notice-test');r.createdAt=nowIso();await putRecord('syncQueue',r);cloudHealthV092={state:'unreachable',failures:1};await refreshStatus();});assert(!(await notice.isVisible()));
  await page.evaluate(async()=>{cloudHealthV092.failures=2;await refreshStatus();});assert.match(await page.locator('#gkSyncTitle').textContent(),/No se pudo sincronizar/);
  await ctx.setOffline(true);await page.evaluate(()=>refreshStatus());assert.match(await page.locator('#gkSyncTitle').textContent(),/Sin internet/);assert(!(await page.locator('#gkSyncRetry').isVisible()));
  assert.deepEqual(errors,[]);await ctx.close();console.log('OK sync notice '+profile.width+'px: normal, retry/error, blocked, stale, cloud, offline, cleared.');
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
