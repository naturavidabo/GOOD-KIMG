const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.');const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===root)f=path.join(f,'index.html');
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':f.endsWith('.jpg')?'image/jpeg':'application/octet-stream');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:360,height:640},userAgent:'Mozilla/5.0 (Linux; Android 7.1.1; SUNMI V2) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/55.0.2883.91 Mobile Safari/537.36',serviceWorkers:'block'});
  let imageRequests=0,inFlight=0,peak=0;await context.route('**/*',async r=>{if(r.request().url().startsWith(origin))return r.continue();if(r.request().url().includes('example.test/photo-')){imageRequests++;inFlight++;peak=Math.max(peak,inFlight);await new Promise(r=>setTimeout(r,80));inFlight--;return r.fulfill({contentType:'image/jpeg',body:fs.readFileSync('assets/logo.jpg')});}return r.abort();});
  await context.addInitScript(()=>{Object.fromEntries=undefined;String.prototype.padStart=undefined;Promise.prototype.finally=undefined;window.AbortController=undefined;CSS.supports=()=>false;Object.defineProperty(navigator,'deviceMemory',{value:1});});
  const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(1000);
  const initial=await page.evaluate(()=>{hideAuthGate();currentCategory='Menú';products=Array.from({length:150},(_,i)=>({id:'p'+i,name:'Producto '+i,category:'Menú',price:10,emoji:'🍔',active:true,imageUrl:'https://example.test/photo-'+i+'.jpg'}));renderProducts();return {lite:gkPosLiteV0913,cards:document.querySelectorAll('.product-card').length,images:document.querySelectorAll('#productGrid img').length};});
  assert.deepEqual(initial,{lite:true,cards:16,images:16});await page.waitForFunction(()=>document.querySelector('#productGrid img:not([hidden])'));assert(peak<=2);assert(imageRequests<16);
  await page.locator('#gkCatalogNext').click();assert.match(await page.locator('#productGrid h3').first().textContent(),/Producto 16/);
  for(let i=0;i<8;i++)await page.locator('#gkCatalogNext').click();assert.equal(await page.locator('#productGrid h3').last().textContent(),'Producto 149');assert.equal(await page.locator('#searchInput').count(),0);
  await page.evaluate(()=>window.beforeQty=document.querySelector('#productGrid img'));await page.locator('#productGrid button[data-delta="1"]').first().click();await page.locator('#productGrid button[data-delta="1"]').first().click();assert.equal(await page.evaluate(()=>cart[0].qty),2);assert(await page.evaluate(()=>window.beforeQty===document.querySelector('#productGrid img')));
  await page.evaluate(()=>{cart=[];renderCart();renderProducts();togglePosLiteV0913();});assert.equal(await page.locator('#productGrid img').count(),150);await page.evaluate(()=>togglePosLiteV0913());assert.equal(await page.locator('#productGrid .product-card').count(),16);
  // Test the actual queue path with mocked transport: automatic sending continues even if broad pulls are throttled.
  const sync=await page.evaluate(async()=>{const tx=db.transaction('syncQueue','readwrite');tx.objectStore('syncQueue').clear();await transactionPromise(tx);
    authContext={userId:'u',businessId:'b',role:'owner',offline:false};authSession={access_token:'mock'};ensureAuthSession=async()=>authSession;
    let pushes=0,pulls=0;registerRemoteDevice=async()=>{};pushUnsyncedAudits=async()=>0;pushQueueItem=async()=>{pushes++;};pullRemoteCoreData=async()=>{pulls++;return {pulled:0};};
    for(let i=0;i<2;i++){await putRecord('syncQueue',{id:'lite-'+i,entity:'sales',entityId:'sale-'+i,status:'pending',createdAt:nowIso(),attempts:0,payload:{id:'sale-'+i}});await syncPendingRecords();}
    const beforeForce=pulls;await syncPendingRecords({force:true});
    return {pushes,pulls,beforeForce,remaining:(await pendingQueueV099(db.transaction('syncQueue','readonly'))).length};});
  assert.deepEqual(sync,{pushes:2,pulls:2,beforeForce:1,remaining:0});
  assert.deepEqual(errors,[]);console.log('OK SUNMI 1 GB / Chrome 55 capability simulation: 150→16 cards; progressive thumbnails, no rebuild on quantity changes; no search bar, paging, quantity, reversible mode, no suppression of pending uploads, manual full pull.');
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
