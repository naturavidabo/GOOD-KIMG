const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{indexedDB}=require('fake-indexeddb');
(async()=>{
 const names=['appMeta','settings','sales','cashSessions','movements','syncQueue','syncConflicts','auditLogs','appErrors','backups','inventoryMovementsLocal','inventoryIngredients','clientPayments','clients','productCatalog','recipesLocal'];
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('gk-reset-audit',1);q.onupgradeneeded=()=>names.forEach(n=>q.result.createObjectStore(n,{keyPath:'id'}));q.onsuccess=()=>resolve(q.result);q.onerror=reject;});
 const ctx={db,console,nowIso:()=> '2026-12-31T04:00:00Z',sessionStorage:{removeItem(){}}};vm.createContext(ctx);
 const app=fs.readFileSync('app.js','utf8');vm.runInContext(app.slice(app.indexOf('const requestPromise ='),app.indexOf('function openDB()'))+app.slice(app.indexOf('async function getRecord('),app.indexOf('async function countRecords(')),ctx);
 vm.runInContext(fs.readFileSync('v098-reset.js','utf8'),ctx);
 const result=await vm.runInContext(`(async()=>{
  const date='2026-12-31T03:30:00Z',later='2026-12-31T04:00:00Z',ctx={businessId:GK_SALES_RESET_BUSINESS_V0935};
  const old={id:'old',date:'2026-12-30',createdAt:date,cashSessionId:'oldcash',orderNumber:5},next={id:'new',date:'2026-12-30',createdAt:later,cashSessionId:'newcash',orderNumber:1};
  await putRecord('sales',old);await putRecord('sales',next);await putRecord('cashSessions',{id:'oldcash',openedAt:date});await putRecord('cashSessions',{id:'newcash',openedAt:later});
  await putRecord('productCatalog',{id:'cola',name:'Coca',price:3,imageUrl:'assets/coca.jpg'});await putRecord('recipesLocal',{id:'recipe',name:'Keep'});
  await putRecord('syncQueue',{id:'qold',entity:'sales',payload:old,status:'review'});await putRecord('syncQueue',{id:'qnew',entity:'sales',payload:next,status:'pending'});await putRecord('syncQueue',{id:'qcat',entity:'productCatalog',payload:{id:'cola'},status:'pending'});
  await putRecord('movements',{id:'m',saleId:'old',createdAt:date});await putRecord('auditLogs',{id:'a',entity:'sales',entityId:'old',createdAt:date});await putRecord('auditLogs',{id:'p',entity:'productCatalog',createdAt:date});
  await putRecord('settings',{id:'order-counter-2026-12-30',value:5});await putRecord('settings',{id:'historical-cash-review-v0934',value:true});await putRecord('settings',{id:'auth-context',value:ctx});
  const no=await resetTrialDataV0935({businessId:'other'});const first=await resetTrialDataV0935(ctx),again=await resetTrialDataV0935(ctx);
  return {no,first,again,sales:(await getAllRecords('sales')).map(x=>x.id),cash:(await getAllRecords('cashSessions')).map(x=>x.id),queue:(await getAllRecords('syncQueue')).map(x=>x.id),audit:(await getAllRecords('auditLogs')).map(x=>x.id),settings:(await getAllRecords('settings')).map(x=>x.id),movements:(await getAllRecords('movements')).length,product:await getRecord('productCatalog','cola'),recipe:(await getAllRecords('recipesLocal')).length};
 })()`,ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{no:false,first:true,again:false,sales:['new'],cash:['newcash'],queue:['qcat','qnew'],audit:['p'],settings:['auth-context'],movements:0,product:{id:'cola',name:'Coca',price:3,imageUrl:'assets/coca.jpg'},recipe:1});
 const scoped=await vm.runInContext(`(async()=>{
   const ctx={businessId:GK_SALES_RESET_BUSINESS_V0935},ids=Array.from(GK_RETIRED_SALES_V0945);
   const target=ids[0],valid='live-13',date='2026-12-31';
   await putRecord('sales',{id:target,date,orderNumber:1,cashSessionId:'newcash'});
   await putRecord('sales',{id:valid,date,orderNumber:13,cashSessionId:'newcash'});
   await putRecord('movements',{id:'test-cash-movement',saleId:target,cashSessionId:'newcash'});
   await putRecord('movements',{id:'valid-cash-movement',saleId:valid,cashSessionId:'newcash'});
   await putRecord('syncQueue',{id:'retired-queue',entity:'sales',entityId:target,payload:{id:target},status:'pending'});
   await putRecord('syncQueue',{id:'valid-queue',entity:'sales',entityId:valid,payload:{id:valid},status:'pending'});
   await putRecord('settings',{id:'order-counter-'+date,value:12});
   const other=await purgeNamedTrialSalesV0945({businessId:'other'});
   const first=await purgeNamedTrialSalesV0945(ctx),again=await purgeNamedTrialSalesV0945(ctx);
   return {other,first,again,removed:!await getRecord('sales',target),kept:!!await getRecord('sales',valid),cash:!!await getRecord('cashSessions','newcash'),movementRemoved:!await getRecord('movements','test-cash-movement'),movementKept:!!await getRecord('movements','valid-cash-movement'),queueRemoved:!await getRecord('syncQueue','retired-queue'),queueKept:!!await getRecord('syncQueue','valid-queue'),counter:(await getRecord('settings','order-counter-'+date)).value,product:!!await getRecord('productCatalog','cola')};
 })()`,ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(scoped)),{other:false,first:true,again:false,removed:true,kept:true,cash:true,movementRemoved:true,movementKept:true,queueRemoved:true,queueKept:true,counter:13,product:true});
 assert(!app.includes('id="syncNowBtn"'));const v09=fs.readFileSync('v09.js','utf8');assert(!v09.includes('id="dashboardSyncBtn"')&&!v09.includes('id="syncForceBtnV09"'));
 db.close();console.log('OK: one-time business-scoped cleanup; old sales/cash/review/counters removed; new sales, catalogue, price, photo, recipe and auth untouched.');
})().catch(e=>{console.error(e);process.exitCode=1});
