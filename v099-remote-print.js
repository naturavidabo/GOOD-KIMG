'use strict';
/* Remote emitter optional; sales and local printer driver stay unchanged. */
let remoteSaleV0946=null,remoteSendingV0946=false,remoteGenerationV0947=0,remoteCheckBusyV0947=false,remotePendingV0947=false,remoteWatcherV0947=null;
function remoteModeKeyV0946(){return authContext&&authContext.businessId?'gk-remote-emitter-'+authContext.businessId:'';}
function remoteModeV0946(){try{return !!remoteModeKeyV0946()&&localStorage.getItem(remoteModeKeyV0946())==='on';}catch(e){return false;}}
async function remoteStatusV0946(saleId=null){
  if(!authContext||authContext.offline||!authSession||!navigator.onLine)throw Error('Conéctate a internet.');
  const {data,error}=await supabaseClient.rpc('gk_print_status_v0947',{p_business:authContext.businessId,p_sale:saleId});if(error)throw error;return data;
}
function remoteModeUIV0946(){
 const b=$('gkEmitterMode');if(!b)return;
 b.textContent=remoteModeV0946()?'Impresión remota: activada':'Impresión remota: desactivada';
 b.setAttribute('aria-pressed',String(remoteModeV0946()));$('gkRemoteDownload').hidden=!authContext;
}
async function toggleRemoteV0946(){
 if(!remoteModeKeyV0946()||remoteSendingV0946||$('printDialog')?.open)return;
 if(remoteModeV0946()){localStorage.removeItem(remoteModeKeyV0946());remoteModeUIV0946();toast('Impresión directa activada.');return;}
 try{let status=await remoteStatusV0946();
   if(status.receiver?.device_id){localStorage.setItem(remoteModeKeyV0946(),'on');remoteModeUIV0946();toast(status.receiver.online?'Emisor activado. SUNMI lista.':'Emisor activado. Los pedidos esperarán a la SUNMI.');}
   else toast('Primero ingresa en GK Receptor y actívalo una vez en la SUNMI.',5500);
 }catch(e){toast('No se pudo comprobar el receptor. Verifica internet.',4500);}
}
const standardShowPrintV0946=showPrint;
function remoteMessageV0947(message){const status=$('gkPrintStatus');status.hidden=!message;status.textContent=message;}
function remoteDialogUIV0947(){
 const b=$('gkRemoteSend'),done=$('printDoneBtn'),dismiss=$('dismissPrint');
 b.hidden=!remoteSaleV0946||remotePendingV0947;b.disabled=remoteSendingV0946||remoteCheckBusyV0947;
 done.hidden=false;done.disabled=remoteSendingV0946;done.textContent=remotePendingV0947?'Seguir vendiendo':'Listo sin imprimir';
 if(dismiss){dismiss.hidden=remoteSendingV0946;dismiss.disabled=remoteSendingV0946;}
}
function stopRemoteWatchV0947(){clearTimeout(remoteWatcherV0947);remoteWatcherV0947=null;}
function scheduleRemoteWatchV0947(){stopRemoteWatchV0947();if(remoteSaleV0946&&$('printDialog').open)remoteWatcherV0947=setTimeout(checkRemoteV0947,3000);}
showPrint=function(sale,title){
  const dialog=$('printDialog');stopRemoteWatchV0947();remoteGenerationV0947++;dialog.classList.remove('gk-remote-mode');remoteSaleV0946=null;remoteSendingV0946=false;remoteCheckBusyV0947=false;remotePendingV0947=false;
  $('gkRemoteSend').hidden=true;$('gkRemoteSend').disabled=false;$('printDoneBtn').disabled=false;
  standardShowPrintV0946(sale,title);
  if(!remoteModeV0946()||sale.status!=='confirmed')return;
  remoteSaleV0946=Object.freeze(JSON.parse(JSON.stringify(sale)));
  dialog.classList.add('gk-remote-mode');$('gkRemoteSend').textContent='Imprimir en SUNMI';remoteCheckBusyV0947=true;
  remoteDialogUIV0947();remoteMessageV0947('Comprobando SUNMI y este pedido…');checkRemoteV0947();
};
function renderRemoteJobStateV0946(data){
 const jobs=Array.isArray(data?.jobs)?data.jobs:[];
 remotePendingV0947=jobs.length>0;
 if(remotePendingV0947){
   const count=jobs.filter(j=>j.status==='confirmed').length;
   if(jobs.some(j=>j.status==='cancelled'))remoteMessageV0947('Pedido anulado; no se enviará otra copia.');
   else if(count===2)remoteMessageV0947('Cliente y cocina enviados a la impresora.');
   else if(data.receiver?.online)remoteMessageV0947('En cola de SUNMI · '+count+' de 2 copias enviadas.');
   else remoteMessageV0947('Pedido en la nube · esperando que vuelva la SUNMI.');
 }else if(!data?.receiver?.device_id)remoteMessageV0947('Activa GK Receptor en la SUNMI por primera vez.');
 else if(!data.receiver.online)remoteMessageV0947('SUNMI desconectada. Puedes dejar el pedido en cola.');
 else remoteMessageV0947('SUNMI conectada · lista para recibir.');
 remoteDialogUIV0947();
}
async function checkRemoteV0947(){
 const sale=remoteSaleV0946,gen=remoteGenerationV0947;if(!sale||remoteSendingV0946||!$('printDialog').open)return;
 remoteCheckBusyV0947=true;remoteDialogUIV0947();
 try{const data=await remoteStatusV0946(sale.id);if(gen===remoteGenerationV0947&&!remoteSendingV0946)renderRemoteJobStateV0946(data);}
 catch(e){if(gen===remoteGenerationV0947&&!remoteSendingV0946)remoteMessageV0947(remotePendingV0947?'No se pudo actualizar la cola. El pedido ya fue enviado.':'No se pudo comprobar SUNMI. Verifica la conexión; el pedido sigue guardado.');}
 finally{if(gen===remoteGenerationV0947){remoteCheckBusyV0947=false;remoteDialogUIV0947();scheduleRemoteWatchV0947();}}
}
async function sendRemoteV0946(){
 const sale=remoteSaleV0946;if(!sale||remoteSendingV0946||remotePendingV0947||remoteCheckBusyV0947||!remoteModeV0946())return;
 const gen=remoteGenerationV0947;remoteSendingV0946=true;stopRemoteWatchV0947();remoteDialogUIV0947();remoteMessageV0947('Guardando ambas copias en la nube…');
 try{
   if(!authContext||authContext.offline||!authSession||!navigator.onLine)throw Error('Conéctate a internet.');
   const device=await getDeviceId();await registerRemoteDevice();
   const {data,error}=await supabaseClient.rpc('gk_print_enqueue_v0947',{p_business:authContext.businessId,p_sale:sale.id,p_device:device,p_name:'',p_received:sale.receivedAmount??null,p_change:sale.changeAmount??null});
   if(error)throw error;if(!Array.isArray(data?.jobs)||data.jobs.length!==2)throw Error('No se pudo comprobar la cola.');
   if(gen===remoteGenerationV0947)renderRemoteJobStateV0946(data);
 }catch(e){
   if(gen===remoteGenerationV0947){remoteMessageV0947('No se confirmó el envío. El pedido sigue guardado; puedes intentarlo de nuevo sin duplicarlo.');
     try{const data=await remoteStatusV0946(sale.id);if(gen===remoteGenerationV0947)renderRemoteJobStateV0946(data);}catch(_){}}
 }finally{if(gen===remoteGenerationV0947){remoteSendingV0946=false;remoteDialogUIV0947();scheduleRemoteWatchV0947();}}
}
document.addEventListener('DOMContentLoaded',()=>{
 $('gkEmitterMode').onclick=toggleRemoteV0946;$('gkRemoteSend').onclick=sendRemoteV0946;
 $('printDialog').addEventListener('cancel',e=>{if(remoteSendingV0946)e.preventDefault();});
 $('printDialog').addEventListener('close',()=>{stopRemoteWatchV0947();remoteGenerationV0947++;remoteSaleV0946=null;remoteSendingV0946=false;remoteCheckBusyV0947=false;});
 $('dismissPrint').addEventListener('click',e=>{if(remoteSendingV0946){e.preventDefault();e.stopImmediatePropagation();}},true);
 $('menuBtn').addEventListener('click',remoteModeUIV0946);remoteModeUIV0946();
});
