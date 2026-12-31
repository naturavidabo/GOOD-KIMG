const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.'),server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname),f=p===root?path.join(root,'index.html'):p;
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:360,height:640},timezoneId:'UTC',serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(500);
 await page.evaluate(async()=>{
   authContext={userId:'owner',businessId:'biz',role:'owner',timezone:'America/La_Paz',offline:false};authSession={user:{id:'owner'}};
   hideAuthGate();window.cloudCash=[];window.rpcCalls=0;window.failResponse=true;
   verifyOnlineV0930=async()=>true;onlinePreflightV0930=async()=>true;
   serverCashForDayV0932=async date=>window.cloudCash.filter(c=>c.business_date===date);
   supabaseClient={rpc:async(name,args)=>{
      if(name!=='gk_open_cash_v0936'||args.p_business_id!=='biz')throw Error('RPC mismatch');
      window.rpcCalls++;if(!window.cloudCash.length)window.cloudCash.push({id:args.p_request_id,business_id:'biz',business_date:args.p_expected_date,status:'open',closed_at:null,opening_amount:args.p_amount,opened_at:nowIso(),updated_at:nowIso()});
      if(window.failResponse){window.failResponse=false;return {error:new Error('Respuesta perdida')};}
      return {data:{created:false,cash:window.cloudCash[0]},error:null};
   },from:()=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[],error:null})})};
   const stale={id:uid(),date:localDateKey(),status:'open',openingAmount:80,openedAt:'2026-12-29T19:00:00Z'};
   await putRecord('cashSessions',stale);currentCash=stale;await loadCash();
   products=[{id:'test',name:'Salchipapa',price:18,category:'Menú',active:true}];cart=[{id:'test',name:'Salchipapa',price:18,qty:2}];payment='Efectivo';openCart();renderCart();cashReceivedV094='40';ensureCashReceivedPanelV094();
 });
 assert.equal(await page.locator('#openCashBtn').textContent(),'Abrir caja');
 assert.equal(await page.evaluate(()=>localDateKey(new Date('2026-12-31T01:00:00Z'))),'2026-12-30');
 await page.locator('#confirmSaleBtn').click();await page.locator('#cashDialog').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>cart[0].qty),2);assert.equal(await page.evaluate(async()=> (await getAllRecords('sales')).length),0);
 await page.locator('#openingAmount').fill('0');await page.locator('#confirmOpenCash').click();
 await page.waitForFunction(()=>document.getElementById('cashOpenResultV0936').textContent.includes('Respuesta perdida'));
 assert.equal(await page.evaluate(()=>window.rpcCalls),1);assert.equal(await page.evaluate(()=>cart[0].qty),2);
 await page.locator('#confirmOpenCash').click();await page.locator('#cashDialog').waitFor({state:'hidden'});
 assert.equal(await page.locator('#openCashBtn').textContent(),'Caja abierta');assert.equal(await page.evaluate(()=>window.rpcCalls),1);
 const result=await page.evaluate(async()=>({id:currentCash.id,cloud:window.cloudCash[0].id,amount:currentCash.openingAmount,qty:cart[0].qty,sales:(await getAllRecords('sales')).length}));
 assert.equal(result.id,result.cloud);assert.equal(result.amount,0);assert.equal(result.qty,2);assert.equal(result.sales,0);
 // Confirm once; use actual IndexedDB ledger and mock only remote receipt.
 await page.evaluate(()=>{confirmRemoteSaleV0930=async sale=>sale;reconcileMarketListV094=async()=>{};});
 await page.locator('#confirmSaleBtn').click();await page.locator('#printDialog').waitFor({state:'visible'});
 const sale=await page.evaluate(async()=>({sales:await getAllRecords('sales'),cloudId:window.cloudCash[0].id,cart:cart.length}));
 assert.equal(sale.sales.length,1);assert.equal(sale.sales[0].cashSessionId,sale.cloudId);assert.equal(sale.sales[0].orderNumber,1);assert.equal(sale.cart,0);
 assert.deepEqual(errors,[]);await ctx.close();
 console.log('OK: wrong device timezone, stale local opening, owner, no sale until opening, lost response, duplicate prevented, zero fund, cart retained, exact cloud cash, order 1.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
