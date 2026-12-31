const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.'),server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname),f=p===root?path.join(root,'index.html'):p;
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(f));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block',userAgent:'Mozilla/5.0 (Linux; Android 7.1.2; V2_PRO-ST-LA) AppleWebKit/537.36 Chrome/101.0.4951.61 Mobile Safari/537.36'});
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await ctx.addInitScript(()=>{window.fullscreenAttempts=0;Element.prototype.requestFullscreen=function(){window.fullscreenAttempts++;return Promise.reject(new Error('not allowed'))}});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(500);
 await page.evaluate(()=>{hideAuthGate();currentCategory='Menú';products=[{id:'tap',name:'Salchipapa',price:18,category:'Menú',emoji:'🍟',active:true,imageUrl:'assets/products/salchipapa.jpg'},{id:'empty',name:'Agotado',price:10,category:'Menú',emoji:'🍔',active:true,status:'soldout'}];cart=[];renderProducts();renderCart();});
 const bar=page.locator('#floatingCart'),card=page.locator('[data-product-id="tap"]'),photo=card.locator('button.product-visual'),plus=card.locator('.product-stepper button[data-delta="1"]'),minus=card.locator('.product-stepper button[data-delta="-1"]');
 assert(!(await bar.isVisible()));await photo.tap();assert(await bar.isVisible());await photo.tap();await plus.tap();
 assert.equal(await card.locator('.product-stepper b').textContent(),'3');assert(await card.locator('.gk-selection-mark').isVisible());assert(await card.evaluate(e=>e.classList.contains('gk-selected')));assert.equal(await card.locator('.product-stepper b').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');assert.equal(await page.evaluate(()=>cart[0].qty),3);assert.equal(await page.locator('#floatingTotal').textContent(),'Bs 54,00'.replace(' ',' '));
 assert(await page.locator('[data-product-id="empty"] button.product-visual').isDisabled());
 for(let i=0;i<3;i++)await minus.tap();
 assert(!(await bar.isVisible()));assert(!(await card.locator('.gk-selection-mark').isVisible()));assert.equal(await page.evaluate(()=>cart.length),0);
 assert.equal(await page.evaluate(()=>window.fullscreenAttempts),1);assert.equal(await page.locator('#gkPortraitGate').count(),0);
 assert.deepEqual(errors,[]);await ctx.close();console.log('OK SUNMI touch: photo ×2 + plus, count and total, sold out, minus to zero, bar hidden again, denied fullscreen non-blocking.');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
