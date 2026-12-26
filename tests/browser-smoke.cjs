const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const server=http.createServer((req,res)=>{let p=path.resolve('.','.'+new URL(req.url,'http://localhost').pathname);if(p===path.resolve('.'))p=path.join(p,'index.html');if(!p.startsWith(path.resolve('.')+path.sep)||!fs.existsSync(p)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':'application/json');res.end(fs.readFileSync(p));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try { for(const profile of [{name:'mobile',width:390,height:844},{name:'legacy-capabilities',width:360,height:640,legacy:true},{name:'desktop',width:1280,height:800}]){
   const ctx=await browser.newContext({viewport:{width:profile.width,height:profile.height},serviceWorkers:'block'});
   await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
   if(profile.legacy)await ctx.addInitScript(()=>{Object.fromEntries=undefined;String.prototype.padStart=undefined;Promise.prototype.finally=undefined;crypto.randomUUID=undefined;window.AbortController=undefined;CSS.supports=()=>false;});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
   await page.goto(origin);await page.waitForTimeout(1500);
   assert(await page.locator('#authGate').isVisible());assert.equal(await page.title(),'Good King V0.9.7');
   const x=await page.evaluate(()=>({id:uid(),active:typeof GKPrinting==='object',legacy:document.documentElement.classList.contains('gk-legacy')}));
   assert.match(x.id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);assert(x.active);if(profile.legacy)assert(x.legacy);
   await page.evaluate(()=>{showPrint({orderNumber:1,createdAt:new Date().toISOString(),items:[{name:'Producto de prueba',qty:2,price:10}],total:20,orderType:'Para llevar',payment:'Efectivo',receivedAmount:30,changeAmount:10,note:'Sin sal'});});
   await page.locator('#ticketFormat').selectOption('thermal');assert(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal')));
   await page.emulateMedia({media:'print'});const w=await page.locator('.ticket').first().evaluate(el=>el.getBoundingClientRect().width);assert(w<220&&w>180,'58mm layout width '+w);
   await page.emulateMedia({media:'screen'});await page.locator('#ticketFormat').selectOption('standard');assert(!(await page.locator('html').evaluate(el=>el.classList.contains('gk-thermal'))));
   assert.deepEqual(errors,[]);console.log('OK '+profile.name+' auth gate, UUID, two tickets, thermal width '+w.toFixed(1));await ctx.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
