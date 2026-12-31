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
