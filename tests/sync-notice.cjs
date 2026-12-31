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
  const menu=page.locator('#menuBtn'),notice=page.locator('#gkSyncNotice'),gate=page.locator('#gkOnlineGate');
  assert(!(await menu.evaluate(e=>e.classList.contains('gk-sync-alert'))));
  await menu.click();assert(!(await notice.isVisible()));await page.evaluate(()=>closeSideMenu());
  await page.evaluate(async()=>{const row=await getRecord('syncQueue','notice-test');row.status='error';row.attempts=1;await putRecord('syncQueue',row);await refreshStatus();});
  assert(!(await notice.isVisible()),'online-only hides old offline notice');
  await page.evaluate(()=>{authSession={user:{id:'test'}};verifyOnlineV0930=async()=>true;syncPendingRecords=async()=>({checked:true,failed:1,blocked:0});showOnlineBlockV0930('Conexión pendiente');});
  await page.locator('#gkOnlineReconnect').click();await page.waitForFunction(()=>document.getElementById('gkOnlineMessage').textContent.includes('no confirmó'));
  assert(await gate.isVisible());
  assert.equal(await page.evaluate(async()=>(await getRecord('syncQueue','notice-test')).status),'error');
  await page.evaluate(()=>{syncPendingRecords=async()=>{const r=await getRecord('syncQueue','notice-test');r.status='synced';await putRecord('syncQueue',r);return {checked:true,synced:1,failed:0,blocked:0};};});
  await page.locator('#gkOnlineReconnect').click();await gate.waitFor({state:'hidden'});
  await ctx.setOffline(true);await page.evaluate(()=>refreshStatus());await gate.waitFor({state:'visible'});assert.match(await page.locator('#gkOnlineMessage').textContent(),/Sin internet/);
  assert(!(await notice.isVisible()));
  assert.deepEqual(errors,[]);await ctx.close();console.log('OK sync notice '+profile.width+'px: online gate, retry/error, pending retained, successful reconnection, offline block.');
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});

