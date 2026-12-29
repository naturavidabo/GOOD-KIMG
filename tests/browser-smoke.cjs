const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const server=http.createServer((req,res)=>{let p=path.resolve('.','.'+new URL(req.url,'http://localhost').pathname);if(p===path.resolve('.'))p=path.join(p,'index.html');if(!p.startsWith(path.resolve('.')+path.sep)||!fs.existsSync(p)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':'application/json');res.end(fs.readFileSync(p));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try { for(const profile of [{name:'mobile',width:390,height:844},{name:'legacy-capabilities',width:360,height:640,legacy:true},{name:'SUNMI-V2',width:360,height:640,legacy:true,android:true},{name:'desktop',width:1280,height:800}]){
   const ctx=await browser.newContext({viewport:{width:profile.width,height:profile.height},serviceWorkers:'block',...(profile.android?{userAgent:'Mozilla/5.0 (Linux; Android 7.1.2; SUNMI V2) AppleWebKit/537.36 Chrome/55.0 Mobile Safari/537.36'}:{})});
   await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   if(profile.legacy)await ctx.addInitScript(()=>{Object.fromEntries=undefined;String.prototype.padStart=undefined;Promise.prototype.finally=undefined;crypto.randomUUID=undefined;window.AbortController=undefined;CSS.supports=()=>false;});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
   await page.goto(origin);await page.waitForTimeout(1500);
   assert(await page.locator('#authGate').isVisible());assert.equal(await page.title(),'Good King V0.9.25');
   await page.evaluate(()=>storageReadyV097);
   // Isolated localhost DB; all external requests blocked; no production credentials.
   const ui=await page.evaluate(()=>{
     hideAuthGate();renderSideLinks();renderProducts();showSideMenu();
     const menu=document.getElementById('sideMenu');
     const box=menu.getBoundingClientRect(),header=menu.querySelector('.side-header').getBoundingClientRect();
     closeSideMenu();
     const first=document.querySelector('.product-stepper button[data-delta="1"]');
     if(!first)throw new Error('No se cargó catálogo de prueba');
     const card=first.closest('.product-card');first.click();first.click();
     const result={version:document.querySelector('.side-footer span').textContent,menuWidth:box.width,header:header.height,quantity:cart[0].qty,same:document.contains(card),toast:document.getElementById('toast').classList.contains('show')};
     cart=[];renderProducts();renderCart();
     return result;
   });
   assert.equal(ui.version,'V0.9.25');assert(ui.menuWidth<=365 && ui.menuWidth>100);
   assert.equal(ui.quantity,2);assert(ui.same);assert(!ui.toast);
   const controls=await page.evaluate(()=>{
     cart=[{id:'a',name:'Hamburguesa doble',qty:1,price:25},{id:'b',name:'Cuarto pierna y contra',qty:1,price:26},{id:'c',name:'Broaster económico',qty:1,price:18}];renderCart();
     const items=$('floatingItems').textContent,search=$('searchInput')===null&&!document.querySelector('.catalog-toolbar .search-box');
     document.querySelector('#paymentGroup [data-value="QR"]').click();
     const hidden=getComputedStyle($('cashReceivedPanelV094')).display,qr=$('confirmSaleBtn').textContent;
     document.querySelector('#paymentGroup [data-value="Efectivo"]').click();
     const cash=Array.from(document.querySelectorAll('[data-cash]')).map(b=>b.dataset.cash);
     cart=[];renderCart();return {items,search,hidden,qr,cash};
   });
   assert.equal(controls.items,'1 × Hamburguesa doble\n1 × Cuarto pierna y contra\n1 × Broaster económico');
   assert.equal(controls.search,true);assert.equal(controls.hidden,'none');assert.equal(controls.qr,'Confirmar pedido QR');assert.deepEqual(controls.cash,['exact','10','20','50','100','200']);
   if(profile.android){
     await page.evaluate(()=>{showSideMenu();$('gkSupport').open=true;});
     const buttons=await page.evaluate(()=>['gkCheckUpdateBtn','gkInstallPrinterBtn'].map(id=>{const e=$(id),c=getComputedStyle(e);return {text:e.textContent,background:c.backgroundColor,color:c.color,visible:e.getBoundingClientRect().height>=40,href:e.getAttribute('href')};}));
     assert.match(await page.locator('#gkPrinterRouteStatus').textContent(),/0.3.2/);assert.equal(buttons[0].background,'rgb(184, 13, 24)');assert.equal(buttons[0].color,'rgb(255, 255, 255)');assert(buttons[0].visible);
     assert.equal(buttons[1].background,'rgb(255, 207, 43)');assert.equal(buttons[1].color,'rgb(33, 31, 38)');assert(buttons[1].visible);assert.equal(buttons[1].href,'./downloads/Impresora-Lite-Good-King-0.3.2.apk');assert.equal(await page.locator('#gkInstallPrinterBtn').getAttribute('download'),'Impresora-Lite-Good-King-0.3.2.apk');
     await page.evaluate(()=>closeSideMenu());
   }
   const ledger=await page.evaluate(async()=>{
     const session={id:uid(),date:localDateKey(),status:'open',openingAmount:80,openedAt:nowIso()};
     await putRecord('cashSessions',session);currentCash=session;
     const draft={items:[{id:'test-only',name:'Producto de prueba',qty:2,price:10}],orderType:'Para llevar',payment:'QR',note:'',total:20};
     const sale=await saveSaleAtomically(draft);
     const before=(await getAllRecords('sales')).length;
     window.prompt=()=> 'Prueba de reversión';window.confirm=()=>true;
     await Promise.all([annulSale(sale.id),annulSale(sale.id)]);
     const reversals=(await getAllRecords('movements')).filter(m=>m.saleId===sale.id&&m.type==='sale_reversal');
     const saved=await getRecord('sales',sale.id);
     await putRecord('cashSessions',{...session,status:'closed'});
     let rejected=false;try{await saveSaleAtomically(draft);}catch(e){rejected=true;}
     return {before,after:(await getAllRecords('sales')).length,reversals:reversals.length,status:saved.status,rejected};
   });
   assert.deepEqual(ledger,{before:1,after:1,reversals:1,status:'cancelled',rejected:true});
   await page.evaluate(()=>{document.getElementById('authGate').classList.remove('hidden');});
   const x=await page.evaluate(()=>({id:uid(),active:typeof GKPrinting==='object',legacy:document.documentElement.classList.contains('gk-legacy')}));
   assert.match(x.id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);assert(x.active);if(profile.legacy)assert(x.legacy);
   await page.evaluate(()=>{showPrint({orderNumber:1,createdAt:new Date().toISOString(),items:[{name:'Producto de prueba',qty:2,price:10}],total:20,orderType:'Para llevar',payment:'Efectivo',receivedAmount:30,changeAmount:10,note:'Sin sal'});});
   assert(await page.locator('#printContent .ticket').first().evaluate(el=>el.classList.contains('client-ticket-v094')));assert.deepEqual(await page.locator('#categoryTabs button').allTextContents(),['Pollo','Comidas','Bebidas','Extras']);assert.equal(await page.locator('#sideLinks button[data-module=orders]').count(),0);if(profile.android){assert(!(await page.locator('#printContent').isVisible()));assert(!(await page.locator('#ticketFormat').isVisible()));assert(await page.locator('#printSunmiCompatBtn').isVisible());assert(await page.locator('#printDoneBtn').isVisible());const b=await page.locator('#printSunmiCompatBtn').boundingBox();assert(b.y+b.height<=profile.height);await page.locator('#printDoneBtn').click();assert(!(await page.locator('#printDialog').isVisible()));assert.equal(await page.locator('#categoryTabs button').first().textContent(),'Pollo');assert.equal(await page.locator('.bottom-nav button').count(),2);assert.deepEqual(errors,[]);console.log('OK SUNMI compact print and sales navigation');await ctx.close();continue;}
   await page.locator('#ticketFormat').selectOption('thermal');assert(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal')));
   await page.emulateMedia({media:'print'});const w=await page.locator('.ticket').first().evaluate(el=>el.getBoundingClientRect().width);assert(w<220&&w>180,'58mm layout width '+w);
   await page.emulateMedia({media:'screen'});await page.locator('#ticketFormat').selectOption('standard');assert(!(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal'))));
   assert.deepEqual(errors,[]);console.log('OK '+profile.name+' auth, menu, version, cart, single reversal, closed cash, UUID, thermal width '+w.toFixed(1));await ctx.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
