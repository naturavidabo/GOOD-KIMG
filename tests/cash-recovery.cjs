const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{indexedDB}=require('fake-indexeddb');
(async()=>{
 const db=await new Promise((resolve,reject)=>{
  const q=indexedDB.open('good-king-test',1);q.onupgradeneeded=()=>{for(const name of ['cashSessions','sales','movements','syncQueue','auditLogs','settings']){const s=q.result.createObjectStore(name,{keyPath:'id'});if(name==='syncQueue')s.createIndex('status','status');}};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
 });
 const context={db,console,authContext:null,supabaseClient:null,currentCash:null,APP_VERSION:'0.9.34',localDateKey:()=>new Date().toISOString().slice(0,10),nowIso:()=>new Date().toISOString(),uid:()=>require('node:crypto').randomUUID(),updateCashUI:()=>{}};
 vm.createContext(context);
 const source=fs.readFileSync('app.js','utf8');
 vm.runInContext(source.slice(source.indexOf('const requestPromise ='),source.indexOf('function openDB()'))+source.slice(source.indexOf('async function getRecord('),source.indexOf('async function countRecords('))+source.slice(source.indexOf('async function pendingQueueV099('),source.indexOf('function pendingProtectsV099(')),context);
 vm.runInContext(fs.readFileSync('v097-cash-recovery.js','utf8'),context);
 context.pendingOnlineV0930=async()=>[];context.onlinePreflightV0930=async()=>{};
 const data=await vm.runInContext(`(async()=>{
   const date=localDateKey(),openedAt=new Date(Date.now()-3600000).toISOString(),createdAt=nowIso();
   const session={id:'stale-cash',date,status:'open',openingAmount:80,openedAt};
   const remote={id:'server-cash',business_id:'test-biz',business_date:date,status:'open',opening_amount:80,opened_at:openedAt,closed_at:null,updated_at:createdAt};
   const salesCloud=[];
   const calls=[];
   authContext={businessId:'test-biz',userId:'test',role:'admin',offline:false};
   // No external requests or production credentials. Real local IndexedDB + fake cloud reads.
   supabaseClient={from(table){
    const filters={};let single=false,lim=Infinity,sort=false;
    const api={select(){return api},eq(k,v){filters[k]=v;return api},is(k,v){filters[k]=v;return api},order(){sort=true;return api},limit(n){lim=n;return api},maybeSingle(){single=true;return api},then(resolve){
       calls.push({table,filters:{...filters}});let rows=(table==='sales'?salesCloud:[remote]).filter(r=>Object.entries(filters).every(([k,v])=>v===null?r[k]==null:r[k]===v));
       if(sort)rows=rows.sort((a,b)=>b.order_number-a.order_number);
       rows=rows.slice(0,lim);return Promise.resolve({data:single?(rows[0]||null):rows,error:null}).then(resolve);
    }};return api;
   }};
   await putRecord('cashSessions',session);
   const sale={id:'pending-sale',cashSessionId:session.id,date,orderNumber:3,status:'confirmed',createdAt,items:[{id:'p',remoteId:'stable-line',qty:1,price:20}],total:20};
   await putRecord('sales',sale);await putRecord('movements',{id:'ledger',saleId:sale.id,cashSessionId:session.id,amount:20,date});
   await putRecord('syncQueue',{id:'pending-sale-queue',entity:'sales',entityId:sale.id,payload:sale,status:'blocked',attempts:8,lastError:'sales_cash_session_id_fkey',createdAt});
   await putRecord('syncQueue',{id:'pending-cash-queue',entity:'cashSessions',entityId:session.id,payload:session,status:'error',attempts:3,createdAt});
   const first=await reconcileCashJournalV0932(),again=await reconcileCashJournalV0932();
   const q=await getRecord('syncQueue','pending-sale-queue'),cashQ=await getRecord('syncQueue','pending-cash-queue'),ledger=await getRecord('movements','ledger'),local=await getRecord('sales',sale.id),old=await getRecord('cashSessions',session.id);
   // Pretend the real push confirmed the repaired journal. The old sale remains the same record.
   await putRecord('syncQueue',{...q,status:'synced'});
   salesCloud.push({id:'other',business_id:'test-biz',business_date:date,order_number:5,cash_session_id:remote.id});
   currentCash=session;let reviewBlocked=false;try{await preflightSaleV0933();}catch(e){reviewBlocked=/Revisa Pedidos/.test(e.message);}
   await preflightSaleV0933();
   const canonical=currentCash.id,counter=(await getRecord('settings','order-counter-'+date)).value;
   const conflict={...sale,id:'conflict-sale',cashSessionId:'other-stale',orderNumber:5};
   await putRecord('sales',conflict);await putRecord('syncQueue',{id:'conflict-q',entity:'sales',payload:conflict,status:'error',createdAt});
   const rejected=await reconcileCashJournalV0932(),conflictQ=await getRecord('syncQueue','conflict-q');
   const tooEarly=resolveCashCandidateV0932([remote],date,'other',{createdAt:'2000-01-01T00:00:00Z'});
   const closed=resolveCashCandidateV0932([{...remote,status:'closed',closed_at:createdAt}],date,'other',sale);
   const ambiguous=resolveCashCandidateV0932([remote,{...remote,id:'second'}],date,'other',sale);
   // New sale must not be allowed when there is no verified open session.
   remote.status='closed';remote.closed_at=createdAt;let refused=false;
   try{await requireServerCashV0932();}catch(e){refused=/No hay caja abierta/.test(e.message);}
   return {reviewBlocked,first,again,queueStatus:q.status,attempts:q.attempts,saleID:q.payload.id,lineID:q.payload.items[0].remoteId,queueCash:q.payload.cashSessionId,localCash:local.cashSessionId,ledgerCash:ledger.cashSessionId,openingStatus:cashQ.status,oldStatus:old.status,oldFund:old.openingAmount,canonical,counter,rejected,conflictCash:conflictQ.payload.cashSessionId,early:tooEarly.row,closed:closed.row,ambiguous:ambiguous.row,refused,cloudScoped:calls.every(c=>c.filters.business_id==='test-biz')};
})()`,context);
  assert.deepEqual(JSON.parse(JSON.stringify(data)),{reviewBlocked:true,first:2,again:0,queueStatus:'pending',attempts:0,saleID:'pending-sale',lineID:'stable-line',queueCash:'server-cash',localCash:'server-cash',ledgerCash:'server-cash',openingStatus:'synced',oldStatus:'superseded',oldFund:80,canonical:'server-cash',counter:5,rejected:0,conflictCash:'other-stale',early:null,closed:null,ambiguous:null,refused:true,cloudScoped:true});
 db.close();
 console.log('OK: FK recovery, stable sale and line IDs, cash ledger, cloud counter, duplicate order refusal, closed/ambiguous/different timeframe refusal, online cash confirmation.');
})().catch(e=>{console.error(e);process.exitCode=1});
