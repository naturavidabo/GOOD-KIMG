const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const server=http.createServer((req,res)=>{let p=path.resolve('.','.'+new URL(req.url,'http://localhost').pathname);if(p===path.resolve('.'))p=path.join(p,'index.html');if(!p.startsWith(path.resolve('.')+path.sep)||!fs.existsSync(p)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':p.endsWith('.jpg')?'image/jpeg':'application/json');res.end(fs.readFileSync(p));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try { for(const profile of [{name:'mobile',width:390,height:844},{name:'legacy-capabilities',width:360,height:640,legacy:true},{name:'SUNMI-V2',width:360,height:640,legacy:true,android:true},{name:'desktop',width:1280,height:800}]){
   const ctx=await browser.newContext({viewport:{width:profile.width,height:profile.height},serviceWorkers:'block',...(profile.android?{userAgent:'Mozilla/5.0 (Linux; Android 7.1.2; SUNMI V2) AppleWebKit/537.36 Chrome/55.0 Mobile Safari/537.36'}:{})});
   await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   if(profile.legacy)await ctx.addInitScript(()=>{Object.fromEntries=undefined;String.prototype.padStart=undefined;Promise.prototype.finally=undefined;crypto.randomUUID=undefined;window.AbortController=undefined;CSS.supports=()=>false;});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
   await page.goto(origin);await page.waitForTimeout(1500);
   assert(await page.locator('#authGate').isVisible());assert.equal(await page.title(),'Good King V0.9.34');
   await page.evaluate(()=>storageReadyV097);
   // Isolated localhost DB; all external requests blocked; no production credentials.
   const ui=await page.evaluate(()=>{
     hideAuthGate();renderSideLinks();renderProducts();showSideMenu();
     const menu=document.getElementById('sideMenu');
     const box=menu.getBoundingClientRect(),header=menu.querySelector('.side-header').getBoundingClientRect();
     closeSideMenu();
     const first=document.querySelector('.product-stepper button[data-delta="1"]');
     if(!first)throw new Error('No se cargó catálogo de prueba');
     const card=first.closest('.product-card'),initiallyHidden=$('floatingCart').hidden;card.querySelector('button.product-visual').click();first.click();const visible=!$('floatingCart').hidden;
     const result={version:document.querySelector('.side-footer span').textContent,menuWidth:box.width,header:header.height,quantity:cart[0].qty,initiallyHidden,visible,same:document.contains(card),toast:document.getElementById('toast').classList.contains('show')};
     cart=[];renderProducts();renderCart();result.hiddenAgain=$('floatingCart').hidden;
     return result;
   });
   assert.equal(ui.version,'V0.9.34');assert(ui.menuWidth<=365 && ui.menuWidth>100);
   assert.equal(ui.quantity,2);assert(ui.initiallyHidden&&ui.visible&&ui.hiddenAgain);assert(ui.same);assert(!ui.toast);
   assert.deepEqual(await page.locator('#categoryTabs button').allTextContents(),['Pollos','Comidas','Bebidas','Extras']);
   await page.getByRole('button',{name:'Pollos',exact:true}).click();
   assert.deepEqual(await page.locator('#productGrid h3').allTextContents(),['Económico pecho','Económico ala','Económico contra','Económico pierna','Cuarto pecho','Cuarto pierna']);
   // Simulate stale or wrong cloud images, including products whose remote IDs differ.
   await page.evaluate(()=>{products=products.map(p=>({...p,imageUrl:'https://images.pexels.com/wrong.jpg'}));renderProducts();});
   const photoMap={'eco-pecho':'pollo-pecho.jpg','eco-ala':'pollo-ala.jpg','broaster-eco':'pollo-contra.jpg','eco-pierna':'pollo-pierna.jpg','cuarto-pecho':'cuarto-pecho.jpg','cuarto-pierna':'cuarto-pierna-contra.jpg'};
   for(const [id,file] of Object.entries(photoMap)){
     const card=page.locator('#productGrid [data-product-id="'+id+'"]');
     await card.scrollIntoViewIfNeeded();
     await page.waitForFunction(({id,file})=>{const i=document.querySelector('#productGrid [data-product-id="'+id+'"] img');return i&&i.complete&&i.naturalWidth>0&&i.src.endsWith('/'+file);},{id,file},{timeout:10000});
     const ratio=await card.locator('.product-visual').evaluate(el=>{const r=el.getBoundingClientRect();return r.width/r.height;});assert(Math.abs(ratio-4/3)<.02,'Full image 4:3 for '+id);
   }
   await page.getByRole('button',{name:'Comidas',exact:true}).click();
   assert.deepEqual((await page.locator('#productGrid h3').allTextContents()).sort(),['Salchipapa','Salchicarne','Hamburguesa simple','Hamburguesa doble','Lomo montado'].sort());
   const meals={'hamb-simple':'hamb-simple.jpg','hamb-double':'hamb-double.jpg','salchipapa':'salchipapa.jpg','salchicarne':'salchicarne.jpg','lomo':'lomo-ref.jpg'};
   for(const [id,file] of Object.entries(meals)){
     await page.locator('#productGrid [data-product-id="'+id+'"]').scrollIntoViewIfNeeded();
     await page.waitForFunction(({id,file})=>{const i=document.querySelector('#productGrid [data-product-id="'+id+'"] img');return i&&i.complete&&i.naturalWidth>0&&i.src.endsWith('/'+file);},{id,file},{timeout:10000});
   }
   await page.locator('#productGrid [data-product-id="hamb-simple"]').scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>{const i=document.querySelector('#productGrid [data-product-id="hamb-simple"] img');return i&&i.complete&&i.naturalWidth>0;},{},{timeout:10000});
   await page.locator('#productGrid [data-product-id="salchicarne"]').scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>{const i=document.querySelector('#productGrid [data-product-id="salchicarne"] img');return i&&i.complete&&i.naturalWidth>0;},{},{timeout:10000});
   const dimensions=await page.evaluate(()=>{const card=document.querySelector('#productGrid [data-product-id="hamb-simple"]'),image=card.querySelector('img'),visual=card.querySelector('.product-visual'),price=card.querySelector('.product-price'),stepper=card.querySelector('.product-stepper'),tabs=Array.from(document.querySelectorAll('#categoryTabs button'));return {fit:getComputedStyle(image).objectFit,width:Math.abs(image.getBoundingClientRect().width-visual.getBoundingClientRect().width),sameRow:Math.abs(price.getBoundingClientRect().top+price.getBoundingClientRect().height/2-stepper.getBoundingClientRect().top-stepper.getBoundingClientRect().height/2)<3,overflow:stepper.getBoundingClientRect().right>card.getBoundingClientRect().right,tabs:tabs.every(t=>t.getBoundingClientRect().right<=innerWidth&&t.getBoundingClientRect().height>=40)};});
   assert.deepEqual(dimensions,{fit:'contain',width:0,sameRow:true,overflow:false,tabs:true});
   await page.evaluate(()=>{window.scrollTo(0,0);document.getElementById('mainPage').scrollTop=0;});
   if(profile.width<=390){const positions=await page.locator('#productGrid .product-card').evaluateAll(cards=>cards.slice(0,2).map(c=>{const r=c.getBoundingClientRect();return {x:r.x,y:r.y}}));assert(positions[1].x>positions[0].x&&Math.abs(positions[1].y-positions[0].y)<2,'Two products per row');}
   if(profile.width<=390){
      const compact=await page.evaluate(()=>{const bar=document.querySelector('.topbar').getBoundingClientRect(),tabs=document.querySelector('#categoryTabs').getBoundingClientRect(),card=document.querySelector('#productGrid .product-card'),title=card.querySelector('h3').getBoundingClientRect(),control=card.querySelector('.product-control-row').getBoundingClientRect();return {top:tabs.top-bar.bottom,gap:control.top-title.bottom,color:getComputedStyle(card.querySelector('[data-delta="1"]')).backgroundColor};});
      assert(compact.top<=6,'Categories attached to header');assert(compact.gap<=6,'No empty title/control space');assert.equal(compact.color,'rgb(216, 90, 0)');
   }
   if(profile.android)await page.screenshot({path:'/tmp/gk0928-sunmi.png'});
   await page.getByRole('button',{name:'Pollos',exact:true}).click();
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
     assert.equal(buttons[1].background,'rgb(255, 207, 43)');assert.equal(buttons[1].color,'rgb(33, 31, 38)');assert(buttons[1].visible);assert.equal(buttons[1].href,'./downloads/Good-King-Impresora-0.3.3.apk');assert.equal(await page.locator('#gkInstallPrinterBtn').getAttribute('download'),'Good-King-Impresora-0.3.3.apk');
     await page.evaluate(()=>closeSideMenu());
   }
   const ledger=await page.evaluate(async()=>{
     const session={id:uid(),date:localDateKey(),status:'open',openingAmount:80,openedAt:nowIso()};
     await putRecord('cashSessions',session);currentCash=session;
     const draft={items:[{id:'test-only',name:'Producto de prueba',qty:2,price:10}],orderType:'Para llevar',payment:'QR',note:'',total:20};
     const sale=await saveSaleAtomically(draft);
     const before=(await getAllRecords('sales')).length;
     window.prompt=()=> 'Prueba de reversión';window.confirm=()=>true;
     // Local atomic-ledger check only: test:online separately verifies the network barriers.
     const realPre=onlinePreflightV0930,realPost=onlineAfterWriteV0930;
     try{onlinePreflightV0930=async()=>{};onlineAfterWriteV0930=async()=>{};await Promise.all([annulSale(sale.id),annulSale(sale.id)]);}finally{onlinePreflightV0930=realPre;onlineAfterWriteV0930=realPost;}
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
   assert(await page.locator('#printContent .ticket').first().evaluate(el=>el.classList.contains('client-ticket-v094')));assert.deepEqual(await page.locator('#categoryTabs button').allTextContents(),['Pollos','Comidas','Bebidas','Extras']);assert.equal(await page.locator('#sideLinks button[data-module=orders]').count(),0);if(profile.android){assert(!(await page.locator('#printContent').isVisible()));assert(!(await page.locator('#ticketFormat').isVisible()));assert(await page.locator('#printSunmiCompatBtn').isVisible());assert(await page.locator('#printDoneBtn').isVisible());const b=await page.locator('#printSunmiCompatBtn').boundingBox();assert(b.y+b.height<=profile.height);await page.locator('#printDoneBtn').click();assert(!(await page.locator('#printDialog').isVisible()));assert.equal(await page.locator('#categoryTabs button').first().textContent(),'Pollos');assert.equal(await page.locator('.bottom-nav button').count(),2);assert.deepEqual(errors,[]);console.log('OK SUNMI compact print and sales navigation');await ctx.close();continue;}
   await page.locator('#ticketFormat').selectOption('thermal');assert(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal')));
   await page.emulateMedia({media:'print'});const w=await page.locator('.ticket').first().evaluate(el=>el.getBoundingClientRect().width);assert(w<220&&w>180,'58mm layout width '+w);
   await page.emulateMedia({media:'screen'});await page.locator('#ticketFormat').selectOption('standard');assert(!(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal'))));
   assert.deepEqual(errors,[]);console.log('OK '+profile.name+' auth, menu, version, cart, single reversal, closed cash, UUID, thermal width '+w.toFixed(1));await ctx.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
