'use strict';
/* Good King: estado real de nube y continuidad local. */
const V092_VERSION=APP_VERSION;
const originalRefreshStatusV092=refreshStatus;
let cloudHealthV092={state:'unknown',checkedAt:null,latencyMs:null,message:null,failures:0};
let cloudProbeV092=null,manualSyncV0910=false,lastSyncFailureV0910=false;
async function probeCloudHealthV092(){
  if(cloudProbeV092)return cloudProbeV092;
  cloudProbeV092=(async()=>{
    if(!navigator.onLine){cloudHealthV092={state:'offline',checkedAt:nowIso(),message:'Sin internet',failures:0};return;}
    try{
      const r=await checkSupabaseHealth();
      cloudHealthV092={id:'cloud-health-v092',state:'healthy',checkedAt:nowIso(),latencyMs:r.latencyMs,message:'Supabase disponible',failures:0};
    }catch(e){
      cloudHealthV092={id:'cloud-health-v092',state:'unreachable',checkedAt:nowIso(),message:friendlyConnectionError(e),failures:(cloudHealthV092.failures||0)+1};
    }
    await putRecord('appMeta',cloudHealthV092);
  })();
  try{await cloudProbeV092;}finally{cloudProbeV092=null;}
}
function syncNoticeStateV0910({queue,online,signedIn,offlineSession,cloudFailures,enabled,attemptFailed,role,now}){
  const pending=queue.filter(i=>i.status==='pending');
  const errors=queue.filter(i=>i.status==='error').length;
  const blocked=queue.filter(i=>i.status==='blocked').length;
  const awaiting=pending.length+errors+blocked;
  const stale=pending.some(i=>{const t=Date.parse(i.createdAt||i.updatedAt||'');return Number.isFinite(t)&&now-t>=10*60*1000;});
  const suffix=awaiting?' '+awaiting+' registro(s) por enviar.':'';
  if(!signedIn)return null;
  if(!online&&!awaiting)return null;
  if(!online)return {title:'Sin internet',detail:'Puedes seguir trabajando; los cambios quedan en este dispositivo.'+suffix,retry:false};
  if(offlineSession&&!awaiting&&cloudFailures<2)return null;
  if(offlineSession)return {title:'Recuperar sesión',detail:'Los cambios están guardados en este dispositivo. Inicia sesión con la misma cuenta para enviarlos.'+suffix,retry:true,recover:true};
  if(blocked&&queue.some(i=>i.status==='blocked'&&/one_open_cash_per_business_day/.test(String(i.lastError||''))))return {title:'Caja duplicada en la misma jornada',detail:'Hay dos aperturas para el mismo día. Conserva los registros; un administrador debe conciliarlas.'+suffix,retry:true};
  if(blocked)return {title:blocked+' registro(s) bloqueado(s)',detail:'Los datos están guardados. Reintenta el envío; en el Centro de sincronización puedes consultar el error de cada registro.'+suffix,retry:true};
  if(!enabled&&awaiting)return {title:'Sincronización desactivada',detail:'Los registros siguen guardados en el dispositivo. Revisa la configuración con un administrador.'+suffix,retry:false};
  if(errors)return {title:errors+' registro(s) en reintento',detail:'El último envío encontró un error. Good King volverá a intentarlo.'+suffix,retry:true};
  if(awaiting&&(attemptFailed||cloudFailures>=2))return {title:'No se pudo sincronizar',detail:'Revisa la conexión con la nube y vuelve a intentar.'+suffix,retry:true};
  if(stale&&role==='helper'&&pending.length&&pending.every(i=>SYNC_ADMIN_ENTITIES_V0910.has(i.entity)))return {title:'Sincronización requiere administrador',detail:'Hay cambios administrativos guardados en este dispositivo. Un usuario autorizado debe revisarlos y enviarlos.'+suffix,retry:false};
  if(stale)return {title:'Sincronización demorada',detail:'Hay registros esperando más de 10 minutos.'+suffix,retry:true};
  return null;
}
function renderSyncNoticeV0910(state){
  const menu=$('menuBtn'),notice=$('gkSyncNotice'),button=$('gkSyncRetry');
  if(!menu||!notice||!button)return;
  menu.classList.toggle('gk-sync-alert',!!state);
  menu.setAttribute('aria-label',state?'Abrir menú: '+state.title:'Abrir menú');
  notice.hidden=!state;
  if(!state)return;
  $('gkSyncTitle').textContent=state.title;
  $('gkSyncDetail').textContent=state.detail;
  button.hidden=!state.retry;
  button.disabled=manualSyncV0910||!navigator.onLine;
  button.textContent=manualSyncV0910?'Sincronizando…':state.recover?'Recuperar sesión':'Reintentar sincronización';
}
refreshStatus=async function(){
  // One indexed read of outstanding rows, instead of cloning the historical queue three times.
  const q=await pendingQueueV099(db.transaction('syncQueue','readonly'));
  updateAuthenticatedUI();
  const pending=q.filter(i=>i.status==='pending').length,errors=q.filter(i=>i.status==='error').length,blocked=q.filter(i=>i.status==='blocked').length;
  const cloud=!navigator.onLine?'Nube pendiente':cloudHealthV092.state==='healthy'?'Nube activa':cloudHealthV092.state==='unreachable'?'Nube sin respuesta':'Nube verificando';
  const s=$('syncStatus');
  if(s){s.textContent=(navigator.onLine?'Internet activo':'Sin internet')+' · '+cloud+' · '+(pending+errors+blocked)+' por enviar'+(errors?' · '+errors+' en reintento':'')+(blocked?' · '+blocked+' bloqueado(s)':'');s.title=cloudHealthV092.message||cloud;s.className=navigator.onLine?(errors||blocked?'warning':'online'):'offline';}
  const state=syncNoticeStateV0910({queue:q,online:navigator.onLine,signedIn:!!authContext,offlineSession:!!authContext?.offline,cloudFailures:cloudHealthV092.failures||0,enabled:runtimeSupabaseConfig.enabled!==false,attemptFailed:lastSyncFailureV0910,role:authContext?.role,now:Date.now()});
  renderSyncNoticeV0910(state);
  const technical=$('gkSyncErrorInfo'),text=$('gkSyncErrorText');if(technical&&text){const blockedItem=q.find(i=>i.status==='blocked'&&i.lastError);technical.hidden=!(blockedItem&&authContext?.role!=='helper');text.textContent=blockedItem?String(blockedItem.entity||'Registro')+': '+String(blockedItem.lastError||'Sin detalle').slice(0,220):'';}
};
const syncBeforeNoticeV0910=syncPendingRecords;
syncPendingRecords=async function(options={}){
  try{
    const result=await syncBeforeNoticeV0910(options);
    if(!result.busy&&navigator.onLine&&authContext&&!authContext.offline&&runtimeSupabaseConfig.enabled!==false){
      if(result.checked){lastSyncFailureV0910=!!result.failed;if(!result.failed)cloudHealthV092={state:'healthy',checkedAt:nowIso(),latencyMs:null,message:'Sincronización verificada',failures:0};}
    }
    return result;
  }catch(error){lastSyncFailureV0910=true;throw error;}
  finally{if(db)await refreshStatus().catch(console.error);}
};
async function retrySyncNoticeV0910(){
  if(manualSyncV0910||!navigator.onLine)return;
  manualSyncV0910=true;
  const button=$('gkSyncRetry');button.disabled=true;button.textContent='Sincronizando…';
  try{
    if(authContext?.offline){
      let session=null;try{session=await ensureAuthSession();}catch(_){}
      if(!session){openAuthRecoveryV0912();return;}
      try{authContext=await loadRemoteUserContext(session,false,authContext);updateAuthenticatedUI();}
      catch(error){authSession=null;await logAppError('auth-recover-v0912',error).catch(()=>{});openAuthRecoveryV0912();return;}
    }
    const result=await syncPendingRecords({force:true});
    if(result.authRequired){openAuthRecoveryV0912();return;}
    if(result.busy)toast('Ya hay una sincronización en curso.');
    else if(result.failed||result.blocked)toast('Hay registros que todavía necesitan revisión. Se conservaron localmente.');
    else if(result.checked)toast('Comprobación de sincronización terminada.');
    else {lastSyncFailureV0910=true;toast('No se pudo comprobar la sesión o la conexión.');}
  }catch(error){lastSyncFailureV0910=true;toast('No se pudo sincronizar. Los cambios siguen en el dispositivo.');await logAppError('sync-notice',error).catch(()=>{});}
  finally{manualSyncV0910=false;await refreshStatus().catch(console.error);}
}
window.addEventListener('DOMContentLoaded',()=>{
  const retry=$('gkSyncRetry');if(retry)retry.onclick=retrySyncNoticeV0910;
  setTimeout(async()=>{
    await storageReadyV097;
    const check=async()=>{await probeCloudHealthV092();await refreshStatus();};
    await check();
    setInterval(async()=>{if(document.visibilityState==='visible')await check().catch(console.error);},300000);
    window.addEventListener('online',()=>check().catch(console.error));
    window.addEventListener('offline',()=>refreshStatus().catch(console.error));
  },80);
});
