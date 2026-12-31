const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve('.');
 const server=http.createServer((req,res)=>{
  let p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(p===root)p=path.join(root,'index.html');
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':p.endsWith('.html')?'text/html':'application/octet-stream');res.end(fs.readFileSync(p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||chromium.executablePath(),headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:360,height:640},serviceWorkers:'block'});
  await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);await page.evaluate(()=>storageReadyV097);await page.waitForTimeout(600);
  await page.evaluate(()=>{hideAuthGate();renderProducts();});
  await page.evaluate(()=>{currentCategory='Extras';renderCategories();renderProducts();});
  const matches=await page.locator('.product-card h3').allTextContents();
  assert(matches.some(text=>text.toLowerCase().includes('porción de arroz')));
  await page.evaluate(()=>{currentCategory='Menú';renderCategories();renderProducts();});await page.locator('.product-stepper button[data-delta="1"]').first().click();
  await page.evaluate(()=>{payment='Efectivo';openCart();renderCart();});
  const input=page.locator('#cashReceivedInputV094');await input.focus();await input.pressSequentially('100.50');
  assert.equal(await input.inputValue(),'100.50');assert(await input.evaluate(el=>document.activeElement===el));
  assert((await page.locator('.cash-change-v094 strong').textContent()).includes('82'));
  await page.evaluate(()=>{closeCart();cart=[];renderCart();});
  const data=await page.evaluate(async()=>{
   const date=localDateKey(),now=nowIso(),stock={id:uid(),inventoryItemId:uid(),name:'Test arroz',baseUnit:'kg',theoreticalQuantity:10,averageCost:8,minimumStock:1,active:true,updatedAt:now};
   const recipe={id:uid(),productId:'test',yieldQuantity:2,indirectCost:4,active:true,updatedAt:now};
   const line={id:uid(),recipeId:recipe.id,ingredientId:stock.id,quantity:1,active:true,updatedAt:now};
   await putRecord('inventoryIngredients',stock);await putRecord('recipesLocal',recipe);await putRecord('recipeItemsLocal',line);
   const session={id:uid(),date,status:'open',openingAmount:80,openedAt:now};await putRecord('cashSessions',session);currentCash=session;
   const draft={items:[{id:'test',name:'Prueba',qty:2,price:10}],orderType:'Para llevar',payment:'Efectivo',note:'',total:20,receivedAmount:30,changeAmount:10};
   let incorrectTotal=false;try{await saveSaleAtomically({...draft,total:21});}catch(e){incorrectTotal=true;}
   const sale=await saveSaleAtomically(draft);
   const deducted=(await getRecord('inventoryIngredients',stock.id)).theoreticalQuantity;
   const report=await reportDataV08(date,date);
   window.prompt=()=> 'Prueba';window.confirm=()=>true;
   const realPre=onlinePreflightV0930,realPost=onlineAfterWriteV0930;
   try{onlinePreflightV0930=async()=>{};onlineAfterWriteV0930=async()=>{};await annulSale(sale.id);}finally{onlinePreflightV0930=realPre;onlineAfterWriteV0930=realPost;}
   const queued=(await getAllRecords('syncQueue')).filter(q=>q.entity==='sales'&&q.entityId===sale.id);
   const status=(await getRecord('sales',sale.id)).status;
   const restored=(await getRecord('inventoryIngredients',stock.id)).theoreticalQuantity;
   const blocked=await applyRemoteRecordV099('sales',{...sale,status:'confirmed',updatedAt:'2099-01-01T00:00:00Z'});
   const staleQueue=queued.find(q=>q.payload.status==='confirmed');
   // Simulate legacy snapshot without line IDs after a newer cancellation.
   const old={...staleQueue.payload,items:staleQueue.payload.items.map(x=>{const y={...x};delete y.remoteId;return y;})};
   await ensureSaleItemRemoteIds(old,staleQueue.id);
   const after=(await getRecord('sales',sale.id));
   const flushed=await getRecord('syncQueue',staleQueue.id);
   const stable=after.items[0].remoteId===flushed.payload.items[0].remoteId&&after.items[0].remoteId===sale.items[0].remoteId;
   const stockProtected=!(await applyRemoteRecordV099('inventoryIngredients',{...stock,theoreticalQuantity:0,updatedAt:'2099-01-01T00:00:00Z'}));
   const oldRecipeQueue=queueRecord('recipesLocal',{recipe,items:[line]});delete oldRecipeQueue.entityId;await putRecord('syncQueue',oldRecipeQueue);
   const groupProtected=!(await applyRemoteGroupV099('recipesLocal','recipeItemsLocal',{...recipe,updatedAt:'2099-01-01T00:00:00Z'},'recipeId',[]))&&!!(await getRecord('recipeItemsLocal',line.id));
   const q1={id:'a',entity:'sales',entityId:'s',payload:{status:'confirmed'},status:'error',createdAt:now,nextAttemptAt:'2099-01-01T00:00:00Z'};
   const q2={id:'b',entity:'sales',entityId:'s',payload:{status:'cancelled'},status:'pending',createdAt:now};
   const q3={id:'c',entity:'sales',entityId:'other',payload:{status:'confirmed'},status:'pending',createdAt:now};
   const plan=syncQueuePlanV099([q2,q3,q1],false,Date.now()).map(x=>x.id);
   const force=syncQueuePlanV099([q2,q3,q1],true,Date.now()).map(x=>x.id);
   const oldCash={id:'old-cash',entity:'cashSessions',entityId:'old-cash',status:'blocked',lastError:'duplicate key violates unique constraint "one_open_cash_per_business"',payload:{status:'open'}};
   const newConflict={...oldCash,id:'new',entityId:'new',lastError:'duplicate key violates unique constraint "one_open_cash_per_business_day"'};
   if(syncQueuePlanV099([oldCash,newConflict],false,Date.now()).map(x=>x.id).join(',')!=='old-cash')throw Error('Only legacy cash constraint should retry automatically');
   oldCash.cashDayRetryV0922=true;
   if(syncQueuePlanV099([oldCash,newConflict],false,Date.now()).length)throw Error('No repeated legacy retries');

   return {incorrectTotal,deducted,restored,cost:sale.estimatedCost,coverage:sale.costCoverage,reportCost:report.estimatedCost,unknown:report.unknownCostSales,status,blocked,stable,afterStatus:after.status,stockProtected,groupProtected,plan,force};
  });
  assert.deepEqual(data,{incorrectTotal:true,deducted:9,restored:10,cost:12,coverage:1,reportCost:12,unknown:0,status:'cancelled',blocked:false,stable:true,afterStatus:'cancelled',stockProtected:true,groupProtected:true,plan:['c'],force:['a','c']});
  const market=await page.evaluate(async()=>{
    const ingredient={id:uid(),inventoryItemId:uid(),name:'Insumo bajo',baseUnit:'kg',purchaseUnit:'kg',conversionFactor:1,theoreticalQuantity:1,minimumStock:3,averageCost:2,active:true};
    await putRecord('inventoryIngredients',ingredient);
    const results=await Promise.all([reconcileMarketListV094(),reconcileMarketListV094()]);
    const list=await getCurrentMarketList();
    const matches=(await getAllRecords('marketListItemsLocal')).filter(row=>row.marketListId===list.id&&row.ingredientId===ingredient.id&&row.active!==false);
    await putRecord('marketListItemsLocal',{...matches[0],autoSuggested:false,plannedQuantity:99});
    const repeat=await reconcileMarketListV094();
    const final=await getRecord('marketListItemsLocal',matches[0].id);
    return {adds:results.reduce((a,r)=>a+r.added,0),matches:matches.length,updated:repeat.updated,manual:final.plannedQuantity};
  });
  assert.deepEqual(market,{adds:1,matches:1,updated:0,manual:99});
  await page.evaluate(()=>showPrint({orderNumber:20,createdAt:nowIso(),items:[{name:'Prueba',qty:2,price:10}],total:20,orderType:'Para llevar',payment:'Efectivo'}));
  await page.locator('#ticketCopy').selectOption('kitchen');assert(await page.locator('.kitchen-ticket-v094').isVisible());assert(!(await page.locator('.client-ticket-v094').isVisible()));
  await page.locator('#ticketCopy').selectOption('client');assert(!(await page.locator('.kitchen-ticket-v094').isVisible()));assert(await page.locator('.client-ticket-v094').isVisible());
  assert((await page.locator('.client-ticket-v094').textContent()).includes('No registrado'));
  assert.deepEqual(errors,[]);
  console.log('OK: catálogo por categoría, teclado de efectivo, total válido, costo directo+indirecto, stock y reversión, UUID estable, protección de datos pendientes y orden de cola, lista automática sin duplicados y respeto a edición manual, copias de ticket.');
  await ctx.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});

