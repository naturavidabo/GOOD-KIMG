'use strict';
/* Online operation only. IndexedDB remains a recovery journal, not an offline mode. */
const priorNormalizeV0930=normalizeSupabaseConfig;
normalizeSupabaseConfig=function(raw={}){return {...priorNormalizeV0930(raw),enabled:true};};
const priorCompleteAuthV0930=completeAuthentication;
completeAuthentication=async function(session,opts={}){
  if(!navigator.onLine)throw new Error('Conexión a internet obligatoria.');
  await priorCompleteAuthV0930(session,{...opts,allowCache:false});
  if(!authContext||authContext.offline)throw new Error('La sesión requiere conexión con Supabase.');
  hideOnlineBlockV0930();
};
continueOffline=function(){showAuthGate('Good King requiere conexión a internet y una sesión verificada.');setAuthPanel('loginForm');};
bootstrapAuthentication=async function(){
  if(!navigator.onLine){showAuthGate('Conéctese a internet.');setAuthPanel(null);return;}
  showAuthGate('Verificando conexión y sesión…');setAuthPanel('authLoadingPanel');
  await seedSupabaseConfig();
  const cached=await getCachedAuthContext(),disabled=(await getRecord('settings','offline-auth-disabled'))?.value===true;
  try {
    if(!navigator.onLine)throw new Error('Sin internet');
    const client=createSupabaseClient();
    if(authSubscription)authSubscription.unsubscribe?.();
    const {data:sub}=client.auth.onAuthStateChange((event,session)=>{
      if(event==='TOKEN_REFRESHED'&&authContext&&session?.user?.id===authContext.userId)authSession=session;
      if(event==='SIGNED_OUT'&&authContext){authSession=null;authContext=null;updateAuthenticatedUI();showAuthGate('La sesión terminó. Ingresa nuevamente.');setAuthPanel('loginForm');}
    });
    authSubscription=sub.subscription;
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    if(data?.session&&!disabled){await completeAuthentication(data.session,{expectedIdentity:cached});return;}
  }catch(error){await logAppError('online-auth-v0930',error).catch(()=>{});}
  authSession=null;authContext=null;updateAuthenticatedUI();
  $('offlineAccessBtn').hidden=true;
  $('loginEmail').value=(await getRecord('settings','last-login-email'))?.value||ADMIN_EMAIL;
  showAuthGate(navigator.onLine?'Inicia sesión.':'Conéctese a internet.');setAuthPanel(navigator.onLine?'loginForm':null);
};
const priorOpenRecoveryV0930=openAuthRecoveryV0912;
openAuthRecoveryV0912=function(){priorOpenRecoveryV0930();$('offlineAccessBtn').hidden=true;};
let onlineBusyV0930=false;
function showOnlineBlockV0930(message){
 const panel=$('gkOnlineGate');if(!panel)return;
 const offline=!navigator.onLine;
 const title=$('gkOnlineTitle'),detail=$('gkOnlineMessage'),retry=$('gkOnlineReconnect');
 if(title)title.textContent=offline?'Conéctese a internet.':'Conexión requerida';
 if(detail){detail.textContent=offline?'':message;detail.hidden=offline;}
 if(retry)retry.hidden=offline;
 panel.hidden=false;
}
function hideOnlineBlockV0930(){const panel=$('gkOnlineGate');if(panel)panel.hidden=true;}
async function verifyOnlineV0930(){
 if(!navigator.onLine)throw new Error('Sin internet. Conéctate para continuar.');
 if(!authContext||authRecoveryV0912)throw new Error('Inicia sesión para continuar.');
 const session=await ensureAuthSession();
 if(!session)throw new Error('La sesión venció. Inicia sesión nuevamente.');
 if(authContext.offline)authContext=await loadRemoteUserContext(session,false,authContext);
 const {data,error}=await supabaseClient.from('business_members').select('business_id,active').eq('business_id',authContext.businessId).eq('user_id',session.user.id).eq('active',true).maybeSingle();
 if(error)throw error;
 if(!data)throw new Error('No se pudo verificar el permiso del negocio.');
 return true;
}
async function waitSyncV0930(fastSale=false){
 // A forced pass is a real server write; never acknowledge a queued record as saved.
 for(let i=0;i<20;i++){
   const result=await syncPendingRecords({force:true,fastSale});
   if(!result.busy){
     if(!result.checked||result.authRequired||result.failed||result.blocked){
       const outstanding=await pendingOnlineV0930();
       const cashError=outstanding.find(q=>q.entity==='sales'&&/sales_cash_session_id_fkey/.test(q.lastError||''));
       if(cashError)throw new Error('Pedido pendiente: la caja asociada no coincide con la nube. Los datos se conservan; verifica la caja antes de repetir el cobro.');
       throw new Error('Supabase no confirmó la sincronización.');
     }
     // A dependent stock movement or cancellation may require another pass.
     if(result.synced>0&&(await pendingOnlineV0930()).length)continue;
     return result;
   }
   await new Promise(resolve=>setTimeout(resolve,350));
 }
 throw new Error('Servidor ocupado. Espera y vuelve a conectar.');
}
function relevantPendingV0930(rows){return rows.filter(q=>authContext?.role!=='helper'||!SYNC_ADMIN_ENTITIES_V0910.has(q.entity));}
async function pendingOnlineV0930(){return relevantPendingV0930(await pendingQueueV099(db.transaction('syncQueue','readonly')));}
async function onlinePreflightV0930(){
 await verifyOnlineV0930();
 let pending=await pendingOnlineV0930();
 if(pending.length||!lastAutoPullV0913){
   await waitSyncV0930();
   pending=await pendingOnlineV0930();
   if(pending.length)throw new Error('Hay registros anteriores sin confirmación de Supabase. Se conservan; consulta con el administrador antes de continuar.');
 }
 hideOnlineBlockV0930();
}
async function onlineAfterWriteV0930(fastSale=false){
 await waitSyncV0930(fastSale);
 if((await pendingOnlineV0930()).length)throw new Error('Supabase aún no confirmó todos los cambios. No se registrarán nuevas operaciones hasta comprobarlos.');
}
async function confirmRemoteSaleV0930(sale){
 await onlineAfterWriteV0930(true);
 if(typeof getRecord==='function'){const saved=await getRecord('sales',sale.id);if(saved?.cashSessionId)sale={...sale,cashSessionId:saved.cashSessionId,orderNumber:saved.orderNumber,items:saved.items||sale.items};}
 const {data,error}=await supabaseClient.from('sales').select('id,order_number,status,cash_session_id,sale_items(id)').eq('id',sale.id).eq('business_id',authContext.businessId).maybeSingle();
 if(error)throw error;
 if(!data||Number(data.order_number)!==Number(sale.orderNumber)||(sale.cashSessionId&&data.cash_session_id!==sale.cashSessionId)||data.status!==(sale.status==='cancelled'?'cancelled':'confirmed')||!Array.isArray(data.sale_items)||data.sale_items.length!==sale.items.length||sale.items.some(line=>line.remoteId&&!data.sale_items.some(remote=>remote.id===line.remoteId)))throw new Error('Supabase no confirmó el pedido completo.');
 return sale;
}
const previousRefreshV0930=refreshStatus;
refreshStatus=async function(){
 await previousRefreshV0930();
 const notice=$('gkSyncNotice');if(notice)notice.hidden=true;
 const menu=$('menuBtn');if(menu){menu.classList.remove('gk-sync-alert');menu.setAttribute('aria-label','Abrir menú');}
 const status=$('syncStatus');if(status)status.textContent=navigator.onLine&&authContext&&!authContext.offline?'Conexión en línea · Supabase':'Conexión no verificada';
 if(!navigator.onLine&&authContext)showOnlineBlockV0930('Sin internet. No se pueden registrar operaciones hasta recuperar la conexión.');
};
async function reconnectOnlineV0930(){
 if(onlineBusyV0930)return;
 onlineBusyV0930=true;
 try{await onlinePreflightV0930();await loadCash();await refreshOrderNumber();hideOnlineBlockV0930();toast('Conexión con Supabase verificada.');}
 catch(error){
   if(!authContext||authContext.offline||!authSession){hideOnlineBlockV0930();if(authContext?.email)openAuthRecoveryV0912();else{showAuthGate('Ingresa con conexión a internet.');setAuthPanel('loginForm');}}
   else showOnlineBlockV0930(error.message||'No se pudo conectar con Supabase.');
 }
 finally{onlineBusyV0930=false;}
}
function onlineMutationV0930(handler){
 return async function(...args){
   const event=args[0];if(event&&typeof event.preventDefault==='function')event.preventDefault();
   if(onlineBusyV0930)return;
   onlineBusyV0930=true;
   try{await onlinePreflightV0930();await handler.apply(this,args);await onlineAfterWriteV0930();}
   catch(error){const msg=error.message||'No se pudo confirmar la operación en Supabase.';showOnlineBlockV0930(msg);toast(msg,5200);}
   finally{onlineBusyV0930=false;}
 };
}
// Cash opening is its own confirmed server transaction (0.9.36).
confirmCloseCash=onlineMutationV0930(confirmCloseCash);
annulSale=onlineMutationV0930(annulSale);
saveClient=onlineMutationV0930(saveClient);
saveClientTransaction=onlineMutationV0930(saveClientTransaction);
saveProduct=onlineMutationV0930(saveProduct);
saveIngredient=onlineMutationV0930(saveIngredient);
saveInventoryAdjustment=onlineMutationV0930(saveInventoryAdjustment);
savePurchase=onlineMutationV0930(savePurchase);
saveRecipe=onlineMutationV0930(saveRecipe);
saveMarketItem=onlineMutationV0930(saveMarketItem);
removeMarketItem=onlineMutationV0930(removeMarketItem);
seedInitialIngredients=onlineMutationV0930(seedInitialIngredients);
saveExpenseV08=onlineMutationV0930(saveExpenseV08);
cancelExpenseV08=onlineMutationV0930(cancelExpenseV08);
window.addEventListener('DOMContentLoaded',()=>{
 if(!navigator.onLine&&!authContext){showAuthGate('Conéctese a internet.');setAuthPanel(null);}
 const retry=$('gkOnlineReconnect');if(retry)retry.onclick=reconnectOnlineV0930;
 window.addEventListener('offline',()=>{if(authContext)showOnlineBlockV0930('Sin internet. No se pueden registrar operaciones.');});
 window.addEventListener('online',()=>{if(authContext)reconnectOnlineV0930();});
});

