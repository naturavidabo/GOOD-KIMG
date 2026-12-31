const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{indexedDB}=require('fake-indexeddb');
(async()=>{
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open('good-king-historical-review',1);q.onupgradeneeded=()=>{for(const name of ['cashSessions','sales','movements','syncQueue','auditLogs','settings','inventoryIngredients']){const s=q.result.createObjectStore(name,{keyPath:'id'});if(name==='syncQueue')s.createIndex('status','status');}};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
 });
 const ctx={db,console,authContext:{businessId:'biz'},supabaseClient:null,currentCash:null,APP_VERSION:'0.9.36',localDateKey:()=> '2026-12-30',nowIso:()=> '2026-12-31T02:00:00Z',uid:()=>require('node:crypto').randomUUID(),updateCashUI(){}};
 vm.createContext(ctx);
 const source=fs.readFileSync('app.js','utf8');
 vm.runInContext(source.slice(source.indexOf('const requestPromise ='),source.indexOf('function openDB()'))+source.slice(source.indexOf('async function getRecord('),source.indexOf('async function countRecords('))+source.slice(source.indexOf('async function pendingQueueV099('),source.indexOf('function pendingProtectsV099(')),ctx);
 vm.runInContext(fs.readFileSync('v097-cash-recovery.js','utf8'),ctx);
 const result=await vm.runInContext(`(async()=>{
  const calls=[],remoteCash={id:'current-cloud',business_id:'biz',business_date:'2026-12-30',status:'open',opening_amount:80,opened_at:'2026-12-30T10:00:00Z'};
  const tables={cash_sessions:[remoteCash],sales:[{id:'already-in-cloud',business_id:'biz',business_date:'2026-12-27',order_number:1}],inventory_items:[{ingredient_id:'ing',business_id:'biz',theoretical_quantity:10}]};
  supabaseClient={from(table){let filters={},single=false;const api={select(){return api},eq(k,v){filters[k]=v;return api},is(k,v){filters[k]=v;return api},order(){return api},limit(){return api},maybeSingle(){single=true;return api},then(resolve){calls.push({table,filters});const rows=tables[table].filter(r=>Object.entries(filters).every(([k,v])=>v===null?r[k]==null:r[k]===v));return Promise.resolve({data:single?rows[0]||null:rows,error:null}).then(resolve)}};return api;}};
  async function seed(id,date,cashSessionId){
   const sale={id,date,cashSessionId,status:'confirmed',orderNumber:1,createdAt:date+'T14:00:00Z',total:20,items:[{id:'p',qty:1,price:20,remoteId:'line-'+id}]};
   await putRecord('sales',sale);await putRecord('syncQueue',{id:'q-'+id,entity:'sales',entityId:id,payload:sale,createdAt:sale.createdAt,status:'blocked',attempts:8,lastError:'sales_cash_session_id_fkey'});
   return sale;
  }
  const old=await seed('old','2026-12-29','old-cash');
  await seed('same-day','2026-12-30','mismatch-today');
  await seed('already-in-cloud','2026-12-27','old-cloud');
  await seed('opening','2026-12-28','pending-opening');
  await putRecord('syncQueue',{id:'opening-q',entity:'cashSessions',payload:{id:'pending-opening',date:'2026-12-28',status:'open'},status:'pending'});
  await putRecord('cashSessions',{id:'old-cash',date:old.date,status:'open',openingAmount:80});
  await putRecord('movements',{id:'ledger',saleId:old.id,cashSessionId:old.cashSessionId,amount:20,date:old.date});
  await putRecord('inventoryIngredients',{id:'ing',theoreticalQuantity:9});
  const dep={id:'stock-old',entity:'inventoryMovementsLocal',status:'pending',payload:{id:'move',referenceType:'sale',referenceId:'old',quantity:-1,ingredient:{id:'ing',theoreticalQuantity:9}}};
  await putRecord('syncQueue',dep);
  const first=await isolateHistoricalCashV0934(),again=await isolateHistoricalCashV0934();
  const archived=await getRecord('syncQueue','q-old'),stock=await getRecord('syncQueue','stock-old'),local=await getRecord('sales','old'),ledger=await getRecord('movements','ledger'),live=await getRecord('inventoryIngredients','ing');
  const pending=await pendingQueueV099(db.transaction('syncQueue','readonly')),all=await historicalReviewRecordsV0934();
  // Refuse credit and interleaved stock changes (cannot guess quantities).
  await seed('unsafe-stock','2026-12-25','not-cloud');
  await putRecord('syncQueue',{id:'related-stock',entity:'inventoryMovementsLocal',status:'pending',payload:{referenceType:'sale',referenceId:'unsafe-stock',ingredient:{id:'ing'}}});
  await putRecord('syncQueue',{id:'other-stock',entity:'inventoryMovementsLocal',status:'pending',payload:{referenceType:'manual',ingredient:{id:'ing'}}});
  const unsafe=await isolateHistoricalCashV0934();
  return {first,again,unsafe,original:JSON.stringify(archived.payload)===JSON.stringify(old),archiveStatus:archived.status,stockStatus:stock.status,stockUnchanged:JSON.stringify(stock.payload)===JSON.stringify(dep.payload),localStatus:local.status,review:!!local.syncReviewV0934,ledgerCash:ledger.cashSessionId,live:live.theoreticalQuantity,pending:pending.map(q=>q.id).sort(),reviewCount:all.length,salesCount:historicalSalesV0934(all).length,cloudScoped:calls.every(c=>c.filters.business_id==='biz'),sameDayQueried:calls.some(c=>c.filters.business_date==='2026-12-30'),unsafeStatus:(await getRecord('syncQueue','q-unsafe-stock')).status};
 })()`,ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{first:1,again:0,unsafe:0,original:true,archiveStatus:'review',stockStatus:'review',stockUnchanged:true,localStatus:'confirmed',review:true,ledgerCash:'old-cash',live:10,pending:['opening-q','q-already-in-cloud','q-opening','q-same-day'],reviewCount:2,salesCount:1,cloudScoped:true,sameDayQueried:false,unsafeStatus:'blocked'});
 db.close();
 console.log('OK: orphan on past day preserved, no cloud writes; original sale/stock/ledger kept, live stock cloud-confirmed, current-day/remote/valid-opening/ambiguous stock conflicts not isolated, queue excludes only review, idempotent.');
})().catch(e=>{console.error(e);process.exitCode=1});
