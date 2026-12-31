'use strict';
// Authorized one-time removal of the launch tests. The exact cutoff comes from
// the completed Supabase reset; server guards refuse older sales/cash writes.
const GK_SALES_RESET_BUSINESS_V0935='8a4a3515-304f-4db5-b6fa-fafb6fd4547a';
const GK_SALES_RESET_CUTOFF_V0935='2026-12-31T03:35:53.352955Z';
const GK_SALES_RESET_MARKER_V0935='sales-reset-v0935';
function retiredTransactionV0935(record,cutoff=GK_SALES_RESET_CUTOFF_V0935){
  const time=Date.parse(record?.openedAt||record?.createdAt||record?.updatedAt||'');
  return !Number.isFinite(time)||time<=Date.parse(cutoff);
}
async function resetTrialDataV0935(context,force=false){
  if(context?.businessId!==GK_SALES_RESET_BUSINESS_V0935)return false;
  const names=['appMeta','settings','sales','cashSessions','movements','syncQueue','syncConflicts','auditLogs','appErrors','backups','inventoryMovementsLocal','inventoryIngredients','clientPayments','clients'];
  const tx=db.transaction(names,'readwrite'),done=transactionPromise(tx),store=n=>tx.objectStore(n);
  if(!force&&await requestPromise(store('appMeta').get(GK_SALES_RESET_MARKER_V0935))){await done;return false;}
  const rows={};for(const name of names)rows[name]=await requestPromise(store(name).getAll());
  const cash=new Set(rows.cashSessions.filter(retiredTransactionV0935Safe).map(x=>x.id));
  const saleRows=rows.sales.filter(s=>retiredTransactionV0935(s)||cash.has(s.cashSessionId)||s.syncReviewV0934);
  const sales=new Set(saleRows.map(x=>x.id));
  const reviewed=new Set(saleRows.filter(x=>x.syncReviewV0934).map(x=>x.id));
  for(const q of rows.syncQueue){
    const p=q.payload||{},id=q.entityId||p.id;
    if(q.entity==='cashSessions'&&(q.status==='review'||retiredTransactionV0935(p)))cash.add(id);
    if(q.entity==='sales'&&(q.status==='review'||retiredTransactionV0935(p)||cash.has(p.cashSessionId))){sales.add(id);if(q.status==='review')reviewed.add(id);}
  }
  for(const s of rows.sales)if(cash.has(s.cashSessionId))sales.add(s.id);
  for(const id of sales)if(id)store('sales').delete(id);
  for(const id of cash)if(id)store('cashSessions').delete(id);
  for(const m of rows.movements)if(sales.has(m.saleId)||cash.has(m.cashSessionId)||(['sale','sale_reversal'].includes(m.type)&&retiredTransactionV0935(m)))store('movements').delete(m.id);
  const stockIds=new Set(),stockDelta=new Map();
  for(const m of rows.inventoryMovementsLocal)if(m.referenceType==='sale'&&(sales.has(m.referenceId)||retiredTransactionV0935(m))){
    stockIds.add(m.id);store('inventoryMovementsLocal').delete(m.id);
    // Historical review in v0.9.34 already restored the live cloud stock.
    if(!reviewed.has(m.referenceId))stockDelta.set(m.ingredientId,(stockDelta.get(m.ingredientId)||0)-Number(m.quantity||0));
  }
  for(const i of rows.inventoryIngredients)if(stockDelta.has(i.id))store('inventoryIngredients').put({...i,theoreticalQuantity:Number(i.theoreticalQuantity||0)+stockDelta.get(i.id)});
  const creditIds=new Set(),balances=new Map();
  for(const p of rows.clientPayments)if(sales.has(p.saleId)){creditIds.add(p.id);store('clientPayments').delete(p.id);balances.set(p.clientId,(balances.get(p.clientId)||0)-Number(p.amount||0)*(p.type==='charge'?1:-1));}
  for(const c of rows.clients)if(balances.has(c.id))store('clients').put({...c,balance:Number(c.balance||0)+balances.get(c.id)});
  const retired=q=>{
    const p=q.payload||{},id=q.entityId||p.id;
    return q.entity==='sales'&&(sales.has(id)||q.status==='review'||retiredTransactionV0935(p)||cash.has(p.cashSessionId))||
      q.entity==='cashSessions'&&(cash.has(id)||retiredTransactionV0935(p))||
      q.entity==='inventoryMovementsLocal'&&(stockIds.has(id)||p.referenceType==='sale'&&(sales.has(p.referenceId)||retiredTransactionV0935(p)))||
      q.entity==='clientPayments'&&(creditIds.has(id)||sales.has(p.saleId));
  };
  for(const q of rows.syncQueue)if(retired(q))store('syncQueue').delete(q.id);
  for(const c of rows.syncConflicts)if(sales.has(c.entityId)||cash.has(c.entityId)||stockIds.has(c.entityId)||creditIds.has(c.entityId)||(['sales','cashSessions'].includes(c.entity)&&retiredTransactionV0935(c)))store('syncConflicts').delete(c.id);
  for(const a of rows.auditLogs)if(['sales','cashSessions','sale_items'].includes(a.entity)&&(sales.has(a.entityId)||cash.has(a.entityId)||retiredTransactionV0935(a)))store('auditLogs').delete(a.id);
  for(const e of rows.appErrors)if(retiredTransactionV0935(e))store('appErrors').delete(e.id);
  for(const b of rows.backups)if(retiredTransactionV0935(b))store('backups').delete(b.id);
  for(const s of rows.settings)if(/^order-counter-/.test(s.id)||['cash-recovery-review-v0932','historical-cash-review-v0934'].includes(s.id))store('settings').delete(s.id);
  store('appMeta').put({id:GK_SALES_RESET_MARKER_V0935,completedAt:nowIso(),cutoff:GK_SALES_RESET_CUTOFF_V0935,removedSales:sales.size,removedCash:cash.size});
  await done;
  try{sessionStorage.removeItem('gk-print-attempt');sessionStorage.removeItem('gk-print-state-v0935');}catch(e){}
  return true;
}
function retiredTransactionV0935Safe(record){return retiredTransactionV0935(record);}


// Explicit, sales-only removal authorized by the owner on 2026-12-31.
// Retire these twelve UUIDs, never an order number or a date range.
const GK_RETIRED_SALES_V0945=new Set(['7dd5b45d-079c-487d-9f52-7c26472a7ad9','47a090ab-4b4a-4593-ab32-5ed5023802ba','844ac53f-a27d-4913-8d7d-eb3a5c0fc531','b88ff6b4-53c5-4729-8417-e16f8e0a60b3','494006e3-e2bf-4c17-9e25-4af5395c5ac9','12807c37-6d6a-4795-8f7b-bf4b1d130f5c','9c4b0c38-738e-463d-affc-2404c209b382','6fbcea5b-5f81-4215-85ed-91c45d15e042','fed72e5b-8de0-40f9-8d40-393460e5b14d','2f06dd9e-15b4-4f5e-9273-d44f22f37fe1','9fd45cdf-0b41-4e52-a6af-901da412aa9f','4a58cc2a-277e-47d0-8d46-0ac6d7195c09']);
function retiredNamedSaleV0945(id,context){return context?.businessId===GK_SALES_RESET_BUSINESS_V0935&&GK_RETIRED_SALES_V0945.has(String(id||''));}
async function purgeNamedTrialSalesV0945(context){
 if(context?.businessId!==GK_SALES_RESET_BUSINESS_V0935)return false;
 const names=['appMeta','settings','sales','movements','syncQueue','syncConflicts','auditLogs','inventoryMovementsLocal','inventoryIngredients','clientPayments','clients'];
 const tx=db.transaction(names,'readwrite'),done=transactionPromise(tx),store=n=>tx.objectStore(n);
 const marker='retired-sales-v0945';
 if(await requestPromise(store('appMeta').get(marker))){await done;return false;}
 const rows={};for(const n of names)rows[n]=await requestPromise(store(n).getAll());
 const retired=id=>retiredNamedSaleV0945(id,context);
 const old=rows.sales.filter(s=>retired(s.id)), oldIds=new Set(old.map(s=>s.id));
 for(const id of GK_RETIRED_SALES_V0945)store('sales').delete(id);
 for(const m of rows.movements)if(retired(m.saleId))store('movements').delete(m.id);
 const inventoryIds=new Set(),deltas=new Map(),creditIds=new Set(),balances=new Map();
 for(const m of rows.inventoryMovementsLocal)if(m.referenceType==='sale'&&retired(m.referenceId)){inventoryIds.add(m.id);store('inventoryMovementsLocal').delete(m.id);deltas.set(m.ingredientId,(deltas.get(m.ingredientId)||0)-Number(m.quantity||0));}
 for(const i of rows.inventoryIngredients)if(deltas.has(i.id))store('inventoryIngredients').put({...i,theoreticalQuantity:Number(i.theoreticalQuantity||0)+deltas.get(i.id)});
 for(const x of rows.clientPayments)if(retired(x.saleId)){creditIds.add(x.id);store('clientPayments').delete(x.id);balances.set(x.clientId,(balances.get(x.clientId)||0)-Number(x.amount||0)*(x.type==='charge'?1:-1));}
 for(const c of rows.clients)if(balances.has(c.id))store('clients').put({...c,balance:Number(c.balance||0)+balances.get(c.id)});
 for(const q of rows.syncQueue){const p=q.payload||{},id=q.entityId||p.id;if((q.entity==='sales'&&retired(id))||(q.entity==='inventoryMovementsLocal'&&(inventoryIds.has(id)||p.referenceType==='sale'&&retired(p.referenceId)))||(q.entity==='clientPayments'&&(creditIds.has(id)||retired(p.saleId))))store('syncQueue').delete(q.id);}
 for(const c of rows.syncConflicts)if((c.entity==='sales'&&retired(c.entityId))||inventoryIds.has(c.entityId)||creditIds.has(c.entityId))store('syncConflicts').delete(c.id);
 for(const a of rows.auditLogs)if(a.entity==='sales'&&retired(a.entityId))store('auditLogs').delete(a.id);
 // Recalculate the historical sequence only for the affected date, never delete a valid future order.
 const dates=new Set(['2026-12-31',...old.map(x=>x.date).filter(Boolean)]);
 const remaining=rows.sales.filter(x=>!retired(x.id));
 for(const date of dates){const key='order-counter-'+date,max=Math.max(0,...remaining.filter(x=>x.date===date).map(x=>Number(x.orderNumber||0)));if(max)store('settings').put({id:key,value:max,updatedAt:nowIso()});else store('settings').delete(key);}
 store('appMeta').put({id:marker,completedAt:nowIso(),removed:oldIds.size});
 await done;
 try{sessionStorage.removeItem('gk-print-attempt');}catch(e){}
 return true;
}
