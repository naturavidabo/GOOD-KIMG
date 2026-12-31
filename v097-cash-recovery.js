'use strict';
/* 0.9.32: recover only validated, same-business / same-day cash references.
   Local IDs and original snapshots are retained for audit; payments are never recreated. */
const CASH_FIELDS_V0932='id,business_id,business_date,opened_at,opening_amount,closed_at,counted_cash,expected_cash,difference,next_fund,status,updated_at';
async function serverCashForDayV0932(date){
  const businessId=authContext.businessId;
  const {data,error}=await supabaseClient.from('cash_sessions').select(CASH_FIELDS_V0932).eq('business_id',businessId).eq('business_date',date).is('deleted_at',null);
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('No se pudo verificar la caja de la jornada.');
  return data.filter(r=>r.business_id===businessId&&r.business_date===date);
}
function cloudCashLocalV0932(row){
  return {id:row.id,date:row.business_date,openedAt:row.opened_at,openingAmount:Number(row.opening_amount||0),closedAt:row.closed_at,closingAmount:row.counted_cash==null?null:Number(row.counted_cash),expectedAmount:row.expected_cash==null?null:Number(row.expected_cash),difference:row.difference==null?null:Number(row.difference),nextFund:row.next_fund==null?null:Number(row.next_fund),status:row.status,updatedAt:row.updated_at,appVersion:APP_VERSION,remote:true};
}
function resolveCashCandidateV0932(rows,date,oldId,sale){
  const exact=rows.find(r=>r.id===oldId&&r.business_date===date);
  if(exact)return {exact:true,row:exact};
  const open=rows.filter(r=>r.business_date===date&&r.status==='open'&&!r.closed_at);
  if(open.length!==1)return {row:null};
  if(sale&&(!Number.isFinite(Date.parse(sale.createdAt))||!Number.isFinite(Date.parse(open[0].opened_at))||Date.parse(sale.createdAt)<Date.parse(open[0].opened_at)))return {row:null};
  return {exact:false,row:open[0]};
}
function pendingStatusV0932(q){return ['pending','error','blocked'].includes(q.status);}
async function reconcileCashJournalV0932(){
  const initial=await pendingQueueV099(db.transaction('syncQueue','readonly'));
  const candidates=initial.filter(q=>q.payload?.date&&((q.entity==='sales'&&q.payload.cashSessionId)||(q.entity==='cashSessions'&&q.payload.status==='open')));
  if(!candidates.length)return 0;
  const dates=Array.from(new Set(candidates.map(q=>q.payload.date)));
  let repaired=0;
  for(const date of dates){
    const rows=await serverCashForDayV0932(date);
    const ids=Array.from(new Set(candidates.filter(q=>q.payload.date===date).map(q=>q.entity==='sales'?q.payload.cashSessionId:q.payload.id)));
    for(const oldId of ids){
      const related=initial.filter(q=>q.payload?.date===date&&q.entity==='sales'&&q.payload.cashSessionId===oldId);
      const candidate=resolveCashCandidateV0932(rows,date,oldId,related.length?related[0].payload:null);
      if(candidate.exact)continue;
      // A new opening with no server counterpart is a legitimate queued operation.
      // Leave it to the existing sync worker; never invent a replacement session.
      if(!candidate.row)continue;
      const target=candidate.row;
      const opens=initial.filter(q=>q.entity==='cashSessions'&&q.payload?.id===oldId);
      if(opens.some(q=>q.payload.status!=='open'||Number(q.payload.openingAmount)!==Number(target.opening_amount)))continue;
      const old=await getRecord('cashSessions',oldId);
      if(old&&(old.date!==date||old.closedAt||!['open','superseded'].includes(old.status||'open')))continue;
      // Do not silently move an existing sale, or reuse another sale's order number.
      let safe=true;
      for(const q of related){
        if(!resolveCashCandidateV0932(rows,date,oldId,q.payload).row){safe=false;break;}
        const p=q.payload;
        const {data,error}=await supabaseClient.from('sales').select('id,order_number,cash_session_id').eq('business_id',authContext.businessId).eq('business_date',date).eq('order_number',Number(p.orderNumber)).maybeSingle();
        if(error)throw error;
        if(data&&(data.id!==p.id||data.cash_session_id!==target.id)){safe=false;break;}
      }
      if(!safe)continue;
      // One local transaction keeps the original sale ID, journal and ledger aligned.
      const tx=db.transaction(['cashSessions','sales','movements','syncQueue','auditLogs','settings'],'readwrite'),done=transactionPromise(tx);
      const store=n=>tx.objectStore(n),getAll=n=>requestPromise(store(n).getAll());
      const [queue,sales,movements,local]=await Promise.all([getAll('syncQueue'),getAll('sales'),getAll('movements'),requestPromise(store('cashSessions').get(oldId))]);
      const pending=queue.filter(pendingStatusV0932);
      const freshCash=pending.filter(q=>q.entity==='cashSessions'&&q.payload?.id===oldId);
      const freshSales=pending.filter(q=>q.entity==='sales'&&q.payload?.date===date&&q.payload.cashSessionId===oldId);
      const checked=new Map(related.map(q=>[q.id,JSON.stringify(q.payload)]));
      if((local&&(local.date!==date||local.closedAt||!['open','superseded'].includes(local.status||'open')))||freshCash.some(q=>q.payload.status!=='open'||Number(q.payload.openingAmount)!==Number(target.opening_amount))||freshSales.some(q=>checked.get(q.id)!==JSON.stringify(q.payload))||(!freshSales.length&&!freshCash.length)){await done;continue;}
      // Never automatically alter a cash session referenced by nonpending sales.
      const saleIds=new Set(freshSales.map(q=>q.payload.id));
      const otherReferences=sales.some(s=>s.cashSessionId===oldId&&!saleIds.has(s.id))||movements.some(m=>m.cashSessionId===oldId&&!saleIds.has(m.saleId));
      if(freshCash.length&&otherReferences){await done;continue;}
      const ts=nowIso();
      for(const q of freshSales){
        store('syncQueue').put({...q,payload:{...q.payload,cashSessionId:target.id},status:'pending',attempts:0,nextAttemptAt:null,lastError:null,updatedAt:ts,cashRecoveryV0932:{previousId:oldId,at:ts}});
      }
      for(const s of sales)if(saleIds.has(s.id)&&s.cashSessionId===oldId)store('sales').put({...s,cashSessionId:target.id,cashRecoveryV0932:{previousId:oldId,at:ts}});
      for(const m of movements)if(saleIds.has(m.saleId)&&m.cashSessionId===oldId)store('movements').put({...m,cashSessionId:target.id});
      for(const q of freshCash)store('syncQueue').put({...q,status:'synced',syncedAt:ts,updatedAt:ts,lastError:null,nextAttemptAt:null,cashRecoveryV0932:{disposition:'equivalent_remote_opening',canonicalId:target.id,at:ts}});
      if(local&&!otherReferences)store('cashSessions').put({...local,status:'superseded',supersededBy:target.id,reconciledAt:ts});
      if(!pending.some(q=>q.entity==='cashSessions'&&q.payload?.id===target.id))store('cashSessions').put(cloudCashLocalV0932(target));
      if(saleIds.size)store('settings').put({id:'cash-recovery-review-v0932',value:true,updatedAt:ts});
      store('auditLogs').put({id:uid(),action:'cash_reference_reconciled',entity:'cashSessions',entityId:target.id,details:{previousId:oldId,saleIds:[...saleIds],equivalentOpening:freshCash.length>0},createdAt:ts,appVersion:APP_VERSION});
      await done;repaired+=freshSales.length+freshCash.length;
    }
  }
  return repaired;
}
async function requireServerCashV0932(){
  const date=localDateKey(),rows=await serverCashForDayV0932(date);
  const open=rows.filter(r=>r.status==='open'&&!r.closed_at);
  if(open.length!==1){
    if(typeof setCashAuthorityV0936==='function')setCashAuthorityV0936(open.length?'unverified':rows.some(r=>r.status==='closed')?'closed-today':'empty',null,date);else{currentCash=null;updateCashUI();}
    const error=new Error(open.length?'Hay más de una caja abierta. Consulta al administrador.':rows.some(r=>r.status==='closed')?'La caja de esta jornada ya fue cerrada.':'Abre la caja para continuar el pedido.');
    error.cashNeedsOpen=!open.length&&!rows.some(r=>r.status==='closed');throw error;
  }
  const selected=cloudCashLocalV0932(open[0]);
  // Preflight drained the queue. Recheck against simultaneous local opening/closing.
  const tx=db.transaction(['cashSessions','syncQueue'],'readwrite'),done=transactionPromise(tx);
  const queue=await pendingQueueV099(tx);
  if(queue.some(q=>q.entity==='cashSessions'&&q.payload?.date===date)){await done;throw new Error('La apertura o cierre de caja aún está pendiente.');}
  tx.objectStore('cashSessions').put(selected);
  await done;if(typeof setCashAuthorityV0936==='function')setCashAuthorityV0936('open',selected,date);else{currentCash=selected;updateCashUI();}
  // A different device may already have used a higher number.
  const {data,error}=await supabaseClient.from('sales').select('order_number').eq('business_id',authContext.businessId).eq('business_date',date).order('order_number',{ascending:false}).limit(1);
  if(error)throw error;
  if(!Array.isArray(data))throw new Error('No se pudo verificar la numeración de pedidos.');
  const n=Number(data[0]?.order_number||0);
  const st=db.transaction('settings','readwrite'),finished=transactionPromise(st),settings=st.objectStore('settings'),key='order-counter-'+date;
  const prev=await requestPromise(settings.get(key));
  if(!prev||Number(prev.value||0)<n)settings.put({id:key,value:n,updatedAt:nowIso()});
  await finished;
  return selected;
}

// A successful retry of an older order must never automatically submit the current cart.
async function preflightSaleV0933(){
  const hadPendingSales=(await pendingOnlineV0930()).some(q=>q.entity==='sales');
  await onlinePreflightV0930();
  const tx=db.transaction('settings','readwrite'),done=transactionPromise(tx),settings=tx.objectStore('settings');
  const review=await requestPromise(settings.get('cash-recovery-review-v0932'));
  if(review?.value)settings.delete('cash-recovery-review-v0932');
  const historical=await requestPromise(settings.get('historical-cash-review-v0934'));
  if(historical?.value)settings.delete('historical-cash-review-v0934');
  await done;
  if(historical?.value){const notice=new Error('Pedidos antiguos separados para revisión. Consulta el menú antes de confirmar únicamente un pedido nuevo.');notice.historicalReview=true;throw notice;}
  if(hadPendingSales||review?.value)throw new Error('Se recuperaron pedidos anteriores. Revisa Pedidos antes de confirmar este carrito para no duplicar el cobro.');
  return requireServerCashV0932();
}

// A historical orphan is evidence to retain, not a sale to post against today's cash.
// Only isolate a past day with no cash in the cloud and a confirmed FK rejection.
async function isolateHistoricalCashV0934(){
  const initial=await pendingQueueV099(db.transaction('syncQueue','readonly'));
  const dateNow=localDateKey(),businessId=authContext.businessId;
  const dates=[...new Set(initial.filter(q=>q.entity==='sales'&&q.payload?.date<dateNow&&/^\d{4}-\d{2}-\d{2}$/.test(q.payload.date)&&q.payload.cashSessionId&&/sales_cash_session_id_fkey/i.test(q.lastError||'')).map(q=>q.payload.date))];
  let isolated=0;
  for(const date of dates){
    const rows=await serverCashForDayV0932(date);
    if(rows.length)continue; // any real session for that day deserves manual or same-day recovery
    const salesQ=initial.filter(q=>q.entity==='sales'&&q.payload?.date===date&&q.payload.cashSessionId);
    const orphanIds=new Set(salesQ.filter(q=>/sales_cash_session_id_fkey/i.test(q.lastError||'')).map(q=>q.payload.cashSessionId));
    const targets=salesQ.filter(q=>orphanIds.has(q.payload.cashSessionId)&&!initial.some(c=>c.entity==='cashSessions'&&c.payload?.id===q.payload.cashSessionId));
    if(!targets.length)continue;
    const ids=new Set(targets.map(q=>q.payload.id));
    if(initial.some(q=>q.entity==='clientPayments'&&ids.has(q.payload?.saleId)))continue; // credit balances require explicit reconciliation
    let safe=true;
    for(const id of ids){
      const {data,error}=await supabaseClient.from('sales').select('id').eq('business_id',businessId).eq('id',id).maybeSingle();
      if(error)throw error;
      if(data){safe=false;break;}
    }
    if(!safe)continue;
    const depends=q=>q.entity==='inventoryMovementsLocal'&&q.payload?.referenceType==='sale'&&ids.has(q.payload.referenceId);
    const deps=initial.filter(depends),related=targets.concat(deps);
    const ingredientIds=new Set(deps.map(q=>q.payload.ingredient?.id||q.payload.ingredientId).filter(Boolean));
    const touchesStock=q=>['inventoryMovementsLocal','inventoryIngredients','purchasesLocal'].includes(q.entity)&&ingredientIds.has(q.payload?.ingredient?.id||q.payload?.ingredientId||q.payload?.id);
    // Absolute stock snapshots must not silently carry forward the unconfirmed consumption.
    // If there are later independent changes to those ingredients, don't guess the balance.
    if(initial.some(q=>touchesStock(q)&&!depends(q)))continue;
    const balances=new Map();
    for(const id of ingredientIds){
      const {data,error}=await supabaseClient.from('inventory_items').select('ingredient_id,theoretical_quantity').eq('business_id',businessId).eq('ingredient_id',id).is('deleted_at',null).maybeSingle();
      if(error)throw error;
      if(!data||data.theoretical_quantity==null||!Number.isFinite(Number(data.theoretical_quantity))){safe=false;break;}
      balances.set(id,Number(data.theoretical_quantity));
    }
    if(!safe||authContext?.businessId!==businessId)continue;
    const stores=['syncQueue','sales','settings','auditLogs'];
    if(ingredientIds.size)stores.push('inventoryIngredients');
    const tx=db.transaction(stores,'readwrite'),done=transactionPromise(tx),store=n=>tx.objectStore(n);
    const [queue,localSales]=await Promise.all([requestPromise(store('syncQueue').getAll()),requestPromise(store('sales').getAll())]);
    const pending=queue.filter(pendingStatusV0932),checked=new Map(related.map(q=>[q.id,JSON.stringify(q)]));
    const fresh=pending.filter(q=>(q.entity==='sales'&&ids.has(q.payload?.id))||depends(q));
    if(fresh.length!==related.length||fresh.some(q=>checked.get(q.id)!==JSON.stringify(q))||pending.some(q=>q.entity==='cashSessions'&&orphanIds.has(q.payload?.id))||pending.some(q=>touchesStock(q)&&!depends(q))||pending.some(q=>q.entity==='clientPayments'&&ids.has(q.payload?.saleId))){await done;continue;}
    const localIngredients=ingredientIds.size?await Promise.all([...ingredientIds].map(id=>requestPromise(store('inventoryIngredients').get(id)))):[];
    if(localIngredients.some(r=>!r)){await done;continue;}
    const ts=nowIso(),review={businessId,date,at:ts,reason:'Caja histórica ausente en Supabase. Venta sin confirmación.'};
    for(const q of fresh)store('syncQueue').put({...q,status:'review',syncReviewV0934:review,updatedAt:ts});
    for(const sale of localSales)if(ids.has(sale.id))store('sales').put({...sale,syncReviewV0934:review});
    // Original quantities remain in the untouched queue payloads; live stock follows confirmed cloud values.
    for(const ing of localIngredients)store('inventoryIngredients').put({...ing,theoreticalQuantity:balances.get(ing.id)});
    store('settings').put({id:'historical-cash-review-v0934',value:true,updatedAt:ts});
    store('auditLogs').put({id:uid(),action:'historical_cash_review_required',entity:'sales',entityId:[...ids][0],details:{date,saleIds:[...ids],cashIds:[...orphanIds],inventorySnapshots:deps.length},createdAt:ts,appVersion:APP_VERSION});
    await done;isolated+=ids.size;
  }
  return isolated;
}
async function historicalReviewRecordsV0934(){
  if(!db||!authContext)return [];
  return (await pendingQueueV099(db.transaction('syncQueue','readonly'),true)).filter(q=>q.status==='review'&&q.syncReviewV0934?.businessId===authContext.businessId);
}
function historicalSalesV0934(rows){
  const byId=new Map();
  for(const q of rows.filter(q=>q.entity==='sales').sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))))byId.set(q.payload.id,q.payload);
  return [...byId.values()].sort((a,b)=>String(b.date).localeCompare(String(a.date))||Number(b.orderNumber)-Number(a.orderNumber));
}
async function refreshHistoricalReviewV0934(){
  const button=$('gkHistoricalReviewBtn');if(!button)return;
  const rows=await historicalReviewRecordsV0934(),sales=historicalSalesV0934(rows);
  button.hidden=!sales.length;button.textContent='Pedidos en revisión ('+sales.length+')';
  button.onclick=async()=>{
    const snapshots=await historicalReviewRecordsV0934();
    $('gkHistoricalList').innerHTML=historicalSalesV0934(snapshots).map(s=>`<article><b>Pedido ${escapeHTML(s.orderNumber)} · ${escapeHTML(s.date)}</b><div>${money(s.total)} · ${escapeHTML(s.payment||'')}</div><small>Sin confirmar en nube · ${escapeHTML((s.items||[]).map(i=>i.qty+' × '+i.name).join(', '))}</small></article>`).join('');
    closeSideMenu();$('gkHistoricalReview').showModal();
  };
}
if(typeof document!=='undefined'){
  document.addEventListener('DOMContentLoaded',()=>{
    $('gkHistoricalClose').onclick=()=>$('gkHistoricalReview').close();
    $('gkHistoricalExport').onclick=async()=>{
      const rows=await historicalReviewRecordsV0934();
      const blob=new Blob([JSON.stringify({version:APP_VERSION,exportedAt:nowIso(),records:rows},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='good-king-pedidos-en-revision-'+localDateKey()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
    };
  });
  const previousHistoricalRefreshV0934=refreshStatus;
  refreshStatus=async function(){await previousHistoricalRefreshV0934();await refreshHistoricalReviewV0934();};
}
