const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.'),server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);const f=p===root?path.join(root,'index.html'):p;
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:360,height:640},serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const page=await ctx.newPage();await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(1200);
 await page.evaluate(async()=>{
  authContext={userId:'owner-id',businessId:'business-id',role:'owner',email:'owner@example.test',displayName:'Owner',offline:true};authSession=null;
  await cacheAuthContext(authContext);hideAuthGate();
  const tx=db.transaction('syncQueue','readwrite');tx.objectStore('syncQueue').clear();await transactionPromise(tx);
  for(let i=0;i<13;i++)await putRecord('syncQueue',{id:'recovery-'+i,entity:'sales',entityId:'recovery-'+i,status:i?'pending':'blocked',createdAt:nowIso(),attempts:i?0:8});
  ensureAuthSession=async()=>null;
  await refreshStatus();
 });
 await page.locator('#menuBtn').click();assert.match(await page.locator('#gkSyncTitle').textContent(),/Recuperar sesión/);assert.match(await page.locator('#gkSyncDetail').textContent(),/13 registro/);
 await page.locator('#gkSyncRetry').click();await page.locator('#loginForm').waitFor({state:'visible'});
 assert.equal(await page.locator('#loginEmail').inputValue(),'owner@example.test');assert(await page.locator('#loginEmail').evaluate(e=>e.readOnly));
 await page.locator('#offlineAccessBtn').click();assert.equal(await page.evaluate(async()=> (await getAllRecords('syncQueue')).filter(i=>i.id.startsWith('recovery-')).length),13);
 await page.locator('#menuBtn').click();await page.locator('#gkSyncRetry').click();
 await page.evaluate(()=>{
  createSupabaseClient=()=>({auth:{signInWithPassword:async()=>({data:{session:{access_token:'mock',user:{id:'different-id',email:'owner@example.test'}}}})}});
 });
 await page.locator('#loginPassword').fill('mock-password');await page.locator('#loginBtn').click();await page.waitForFunction(()=>document.getElementById('loginResult').textContent.includes('no coincide'));assert.equal(await page.evaluate(()=>authContext.userId),'owner-id');
 await page.evaluate(()=>{
  createSupabaseClient=()=>({auth:{signInWithPassword:async()=>({data:{session:{access_token:'mock',user:{id:'owner-id',email:'owner@example.test'}}}})},from:(table)=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{business_id:'business-id',role:'owner'}}),single:async()=>({data:table==='businesses'?{id:'business-id',active:true,name:'Good King'}:{id:'owner-id',active:true,display_name:'Owner'}})};return q;}});
  ensureAuthSession=async()=>authSession;
  registerRemoteDevice=async()=>{};pushUnsyncedAudits=async()=>0;pullRemoteCoreData=async()=>({pulled:0});
  window.sentRecovery=[];pushQueueItem=async(item)=>{window.sentRecovery.push(item.id);};
 });
 await page.locator('#loginPassword').fill('mock-password');await page.locator('#loginBtn').click();await page.waitForFunction(()=>window.sentRecovery?.length===13&&!syncInProgress,{},{timeout:12000});
 assert.equal(await page.evaluate(async()=>(await getAllRecords('syncQueue')).filter(i=>i.id.startsWith('recovery-')&&i.status==='synced').length),13);
 assert.equal(await page.evaluate(()=>new Set(window.sentRecovery).size),13);
 // Real lightweight authentication client: expiry and concurrent refresh, plus transient error retention.
 const result=await page.evaluate(async()=>{
   const realFetch=window.fetch;let calls=0,fail=true;
   const c=window.supabase.createClient('https://auth.example.test','public',{auth:{storageKey:'test-refresh'}});
   const expired={access_token:'expired',refresh_token:'refresh-old',expires_at:1,user:{id:'owner-id'}};
   localStorage.setItem('test-refresh',JSON.stringify(expired));
   window.fetch=async()=>{calls++;if(fail)throw new TypeError('Failed to fetch');return new Response(JSON.stringify({access_token:'new',refresh_token:'refresh-new',expires_at:Math.floor(Date.now()/1000)+3600,user:{id:'owner-id'}}),{status:200});};
   try{const first=await c.auth.getSession();const retained=JSON.parse(localStorage.getItem('test-refresh')).refresh_token;fail=false;const before=calls;const both=await Promise.all([c.auth.getSession(),c.auth.getSession(),c.auth.getSession()]);return {retained,failed:!!first.error,refreshCalls:calls-before,tokens:both.map(x=>x.data.session.access_token)};}finally{window.fetch=realFetch;localStorage.removeItem('test-refresh');}
 });
 assert.deepEqual(result,{retained:'refresh-old',failed:true,refreshCalls:1,tokens:['new','new','new']});
 console.log('OK recovery: 13 preserved on cancel, wrong identity rejected, correct identity resumes, transient refresh retains token, one refresh for concurrent requests.');
 await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
