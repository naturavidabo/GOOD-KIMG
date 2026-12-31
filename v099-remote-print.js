'use strict';
/* Optional emitter mode. Direct 0.3.7 remains untouched when mode is off. */
let remoteSaleV0946=null,remoteSendingV0946=false;
function remoteModeKeyV0946(){return authContext&&authContext.businessId?'gk-remote-emitter-'+authContext.businessId:'';}
function remoteModeV0946(){try{return !!remoteModeKeyV0946()&&localStorage.getItem(remoteModeKeyV0946())==='on';}catch(e){return false;}}
async function remoteStatusV0946(saleId=null){
  if(!authContext||authContext.offline||!authSession||!navigator.onLine)throw Error('Conéctate a internet.');
  const {data,error}=await supabaseClient.rpc('gk_print_status_v0937',{p_business:authContext.businessId,p_sale:saleId});
  if(error)throw error;return data;
}
function remoteModeUIV0946(){
 const b=$('gkEmitterMode');if(!b)return;
 b.textContent=remoteModeV0946()?'Impresión remota: activada':'Impresión remota: desactivada';
 b.setAttribute('aria-pressed',String(remoteModeV0946()));
 $('gkRemoteDownload').hidden=!authContext;
}
async function toggleRemoteV0946(){
  if(!remoteModeKeyV0946()||remoteSendingV0946||$('printDialog')?.open)return;
  if(remoteModeV0946()){localStorage.removeItem(remoteModeKeyV0946());remoteModeUIV0946();toast('Impresión directa activada.');return;}
  try{let status=await remoteStatusV0946();
    if(status.receiver?.online){localStorage.setItem(remoteModeKeyV0946(),'on');remoteModeUIV0946();toast('Emisor activado.');}
    else toast('Primero abre GK Receptor en la SUNMI y actívalo.',5500);
  }catch(e){toast('No se pudo comprobar el receptor.',4500);}
}
const standardShowPrintV0946=showPrint;
showPrint=function(sale,title){
  const dialog=$('printDialog');dialog.classList.remove('gk-remote-mode');remoteSaleV0946=null;remoteSendingV0946=false;
  $('gkRemoteSend').hidden=true;$('gkRemoteSend').disabled=false;
  standardShowPrintV0946(sale,title);
  if(!remoteModeV0946()||sale.status!=='confirmed')return;
  remoteSaleV0946=Object.freeze(JSON.parse(JSON.stringify(sale)));
  dialog.classList.add('gk-remote-mode');$('gkRemoteSend').hidden=false;$('gkRemoteSend').textContent='Imprimir en SUNMI';
  $('printDoneBtn').hidden=false;$('printDoneBtn').textContent='Listo sin imprimir';
  const id=sale.id;
  remoteStatusV0946(id).then(data=>{if(remoteSaleV0946?.id!==id||remoteSendingV0946)return;renderRemoteJobStateV0946(data);}).catch(()=>{});
};
function renderRemoteJobStateV0946(data){
 const jobs=Array.isArray(data?.jobs)?data.jobs:[];
 const complete=jobs.length===2&&jobs.every(j=>j.status==='confirmed');
 const pending=jobs.length>0;
 const status=$('gkPrintStatus');
 if(pending){
   $('gkRemoteSend').hidden=true;
   $('printDoneBtn').hidden=false;$('printDoneBtn').textContent='Seguir vendiendo';
   status.textContent=complete?'Ambas copias enviadas a la impresora.':jobs.some(j=>j.status==='cancelled')?'Pedido anulado; no se enviará otra copia.':'Pedido enviado a SUNMI. El receptor gestiona cliente y cocina.';
   status.hidden=false;
 }else if(data?.receiver?.online===false){status.textContent='SUNMI no está disponible. Tu pedido está guardado.';status.hidden=false;}
}
async function sendRemoteV0946(){
 const sale=remoteSaleV0946;if(!sale||remoteSendingV0946||!remoteModeV0946())return;
 remoteSendingV0946=true;const btn=$('gkRemoteSend'),done=$('printDoneBtn'),status=$('gkPrintStatus');
 btn.disabled=true;done.disabled=true;status.hidden=false;status.textContent='Enviando ambas copias…';
 try{
   // Existing RPC checks sale/cloud lines and assigns exactly two copies transactionally.
   const device=await getDeviceId();await registerRemoteDevice();
   const {data,error}=await supabaseClient.rpc('gk_print_enqueue_v0937',{p_business:authContext.businessId,p_sale:sale.id,p_device:device,p_name:'',p_received:sale.receivedAmount??null,p_change:sale.changeAmount??null});
   if(error)throw error;if(!Array.isArray(data?.jobs)||data.jobs.length!==2)throw Error('No se pudo comprobar la cola.');
   renderRemoteJobStateV0946(data);
 }catch(e){status.textContent='No se confirmó el envío. El pedido está guardado; puedes intentar enviar el mismo pedido de nuevo.';status.hidden=false;try{const data=await remoteStatusV0946(sale.id);renderRemoteJobStateV0946(data);}catch(_){}}
 finally{remoteSendingV0946=false;btn.disabled=false;done.disabled=false;}
}
document.addEventListener('DOMContentLoaded',()=>{
 $('gkEmitterMode').onclick=toggleRemoteV0946;
 $('gkRemoteSend').onclick=sendRemoteV0946;
 $('printDialog').addEventListener('cancel',e=>{if(remoteSendingV0946)e.preventDefault();});
 $('menuBtn').addEventListener('click',remoteModeUIV0946);
 remoteModeUIV0946();
});
