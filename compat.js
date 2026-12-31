/* Capacidades mínimas de navegadores Chromium 55 y superiores. No modifica autenticación ni datos. */
(function () {
  if (!Object.fromEntries) Object.fromEntries = function (entries) {
    var result = {};
    for (var pair of entries) Object.defineProperty(result,pair[0],{value:pair[1], enumerable:true, writable:true, configurable:true});
    return result;
  };
  if (!String.prototype.padStart) String.prototype.padStart = function (length, fill) {
    var value=String(this), pad=fill===undefined?' ':String(fill), needed=length-value.length;
    return needed>0 && pad ? pad.repeat(Math.ceil(needed/pad.length)).slice(0,needed)+value : value;
  };
  if (!Promise.prototype.finally) Promise.prototype.finally = function (callback) {
    return this.then(function(value){return Promise.resolve(callback()).then(function(){return value;});},function(error){return Promise.resolve(callback()).then(function(){throw error;});});
  };
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach=Array.prototype.forEach;
  if (!window.CSS || !CSS.supports || !CSS.supports('display','grid') || !CSS.supports('width','min(1px, 2px)')) document.documentElement.classList.add('gk-legacy');
  // The WebView may not expose a valid Android platform print service.
  var nativePrinter = /SUNMI|V2[ _-]?PRO|T5921/i.test(navigator.userAgent);
  var android = /Android/i.test(navigator.userAgent) || nativePrinter;
  var embeddedPrinter = /GoodKingAndroid/i.test(navigator.userAgent);
  var legacyPos = nativePrinter || /Android\s+7\.1\.2(?:[;\s)]|$)/i.test(navigator.userAgent);
  // SUNMI uses the new one-copy protocol. Older connectors are not silently selected.
  function printerRoute(){
    if(/GoodKingAndroid\/0\.9\.35/i.test(navigator.userAgent))return 'tickets34';
    if(embeddedPrinter)return 'compat';
    // Chrome/Android uses only the current standalone protocol. The old embedded APK
    // keeps its private route, since it cannot open the external connector.
    return android?'tickets37':'compat';
  }
  function routeLabel(){return printerRoute()==='tickets37'?'GK Impresión · 0.3.7':printerRoute()==='tickets34'?'Good King Impresora integrada · 0.3.4':'Conector compatible 0.1.2';}


  document.documentElement.classList.toggle('gk-native-pos',android);
  var currentSale = null;
  var copyMode='both';
  var format,printStage='client',pendingCopy='',ticketName='',verifyCopy=false,nativeJob='',printIssue=false;
  function readFormat() {
    try { var value=localStorage.getItem('gk-print-format'); if(value==='thermal'||value==='standard')return value; } catch(e){}
    return nativePrinter?'thermal':'standard';
  }
  function choose(value) {
    format=value==='thermal'?'thermal':'standard';
    document.documentElement.classList.toggle('gk-thermal',format==='thermal');
    var field=document.getElementById('ticketFormat');
    if(field)field.value=format;
    try {localStorage.setItem('gk-print-format',format);}catch(e){}
  }
  // Render from the saved sale, not HTML or form inputs. Only the ticket text is sent.
  function clean(value) {
    return String(value == null ? '' : value).replace(/[\x00-\x1f\x7f-\x9f]/g,' ').replace(/\s+/g,' ').trim();
  }
  function amount(value) {
    var n=Number(value);
    return 'Bs '+(Number.isFinite(n)?n:0).toFixed(2);
  }
  function centered(value){var t=clean(value);return ' '.repeat(Math.max(0,Math.floor((32-t.length)/2)))+t;}
  function wrap(value,width){var t=clean(value),out=[];while(t.length>width){var at=t.lastIndexOf(' ',width);if(at<1)at=width;out.push(t.slice(0,at));t=t.slice(at).trim();}if(t)out.push(t);return out;}
  function makeTicket(sale,mode,name) {
    mode=mode||'both';
    var number=clean(sale.orderNumber), lines=[], sep='--------------------------------';
    var date=new Date(sale.createdAt),dateText=isNaN(date.getTime())?'':date.toLocaleString('es-BO');
    function addHeader(copy){
      lines.push(centered('GOOD KING'),centered('PEDIDO '+number),centered(copy),centered(clean(sale.orderType).toUpperCase()),centered(dateText));
      if(copy==='CLIENTE'&&clean(name))lines.push.apply(lines,wrap('Nombre: '+clean(name),32));
      lines.push(sep);
      if(sale.status==='cancelled')lines.push(centered('*** VENTA ANULADA ***'));
    }
    if(mode!=='kitchen'){
      addHeader('CLIENTE');
      (sale.items||[]).forEach(function(item){lines.push.apply(lines,wrap(clean(item.qty)+' x '+clean(item.name),32));lines.push(amount(Number(item.qty)*Number(item.price)).padStart(32,' '));});
      lines.push(sep,centered('TOTAL: '+amount(sale.total)),'Pago: '+clean(sale.payment));
      if(sale.payment==='Efectivo'&&sale.receivedAmount!=null)lines.push('Recibido: '+amount(sale.receivedAmount));
      if(sale.payment==='Efectivo'&&sale.changeAmount!=null)lines.push('Cambio: '+amount(sale.changeAmount));
      lines.push(centered('Gracias por su compra'),'','');
    }
    if(mode!=='client'){
      addHeader('COCINA');
      (sale.items||[]).forEach(function(item){lines.push.apply(lines,wrap(clean(item.qty)+' x '+clean(item.name).toUpperCase(),32));});
      if(sale.note)lines.push.apply(lines,wrap('INDICACIONES: '+clean(sale.note),32));
      lines.push(sep,'','');
    }
    return lines.join('\n');
  }
  function actualCopy(){return copyMode==='both'?(printStage==='cut'||printStage==='done'?'kitchen':'client'):copyMode;}
  function updatePrintFlow(){
    var main=document.getElementById('printSunmiCompatBtn'),retry=document.getElementById('gkRetryClientBtn'),step=document.getElementById('gkPrintStep'),confirm=document.getElementById('gkPrintConfirmBtn');
    var clientCheck=verifyCopy&&pendingCopy==='client',kitchenCheck=verifyCopy&&pendingCopy==='kitchen';
    if(main){main.hidden=!!(android&&(nativeBusy||printStage==='done'||kitchenCheck||printIssue));main.textContent=copyMode==='both'?(printStage==='cut'||clientCheck?'Imprimir cocina':'Imprimir'):(copyMode==='client'?'Imprimir cliente':'Imprimir cocina');}
    // Normal flow has exactly the relevant action. Stop a mismatched job with the header ×.
    if(retry)retry.hidden=true;
    if(confirm)confirm.hidden=true;
    var done=document.getElementById('printDoneBtn');if(done){done.hidden=!!(android&&(nativeBusy||(!printIssue&&!kitchenCheck&&(clientCheck||printStage==='cut'))));done.textContent=(printStage==='done'||kitchenCheck||printIssue)?'Seguir vendiendo':'Listo sin imprimir';}
    var close=document.getElementById('dismissPrint');if(close&&android){close.hidden=nativeBusy||!verifyCopy;close.setAttribute&&close.setAttribute('aria-label','Detener impresión');}
    var help=document.getElementById('gkPrinterHelp');if(help&&android)help.hidden=true;
    var nameRow=document.querySelector?document.querySelector('.gk-ticket-name'):null;if(nameRow)nameRow.hidden=true;
    if(step){step.hidden=!android||!currentSale||!printIssue;step.textContent=printIssue?'No se pudo confirmar el envío. El pedido está guardado.':'';}
    var selected=android?actualCopy():copyMode;
    document.documentElement.classList.toggle('gk-copy-kitchen',selected==='kitchen');
    document.documentElement.classList.toggle('gk-copy-client',selected==='client');
  }
  function setTicketName(value){ticketName=clean(value).slice(0,60);var node=document.getElementById('gkTicketNamePreview');if(node){node.textContent=ticketName?'Nombre: '+ticketName:'';node.hidden=!ticketName;}}
  function dispatchSale(event,selected){
    if(!currentSale||nativeBusy||verifyCopy||printStage==='done'){if(event)event.preventDefault();return;}
    printIssue=false;pendingCopy=selected||actualCopy();
    var route=printerRoute(),ticket=makeTicket(currentSale,pendingCopy,ticketName);
    // Exactly one immutable copy per intent; no kitchen data is sent with the client.
    nativePrint(ticket,route,event,'',currentSale.id+'-'+pendingCopy);
  }
  function confirmPrinted(){
    if(!verifyCopy&&!pendingCopy)return;
    var copy=pendingCopy;
    verifyCopy=false;pendingCopy='';nativeJob='';
    printStage=copyMode==='both'&&copy==='client'?'cut':'done';
    resetNative('');updatePrintFlow();
  }
  function retryPrinted(event){
    if(!verifyCopy||nativeBusy)return;
    // Wrong or missing paper must halt the sequence, never send another copy automatically.
    if(event)event.preventDefault();
    verifyCopy=false;pendingCopy='';nativeJob='';printStage='done';resetNative('Impresión detenida. El pedido sigue guardado. Revisa la salida pendiente en GK Impresión antes de reimprimir.');updatePrintFlow();
  }
  var testTicket='GOOD KING\nPEDIDO 9000\nCLIENTE\nPRUEBA DE IMPRESORA 58 MM\n--------------------------------\n01234567890123456789012345678901\nImpresion correcta si se lee todo.\n';
  // Explicit Android intent. Chrome can fall back to a local help page, never a blank URL.
  var nativeBusy=false, nativeTimer=null, nativeLeftPage=false, jobSequence=0;
  // The compatibility APK has its own package, avoiding a signature conflict
  // with a previously installed debug connector. No automatic second attempt.
  function nativeUrl(ticket,mode,kitchenTicket,jobId) {
    if(typeof ticket!=='string'||!ticket.trim()||ticket.length>7000)throw new Error('Ticket vacío o demasiado largo.');
    var fallback=new URL('printer-help.html',document.baseURI).href;
    jobId=jobId||'pedido-'+Date.now()+'-'+(++jobSequence);
    var direct=mode==='tickets37',sync=mode==='tickets34',scheme=direct?'gkprintclean':sync?'gkprintone':'goodkingprint',pkg=direct?'bo.goodking.tickets.clean':sync?'bo.goodking.tickets.one':'bo.goodking.print.compat';
    var identity='';if(direct){var lines=ticket.split('\n'),order=(lines[1]||'').trim().match(/^PEDIDO (\d+)$/),copy=(lines[2]||'').trim();if(!order||!(/^(CLIENTE|COCINA)$/).test(copy))throw new Error('No se pudo identificar el pedido y la copia.');identity=';S.order='+encodeURIComponent(order[1])+';S.copy='+copy;}
    return 'intent://print/'+encodeURIComponent(jobId)+'#Intent;scheme='+scheme+';package='+pkg+';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.ticket='+encodeURIComponent(ticket)+';S.jobId='+encodeURIComponent(jobId)+identity+';S.browser_fallback_url='+encodeURIComponent(fallback)+';end';

  }
  function rememberTicket(ticket,mode,kitchenTicket,jobId){
    try{sessionStorage.setItem('gk-print-attempt',JSON.stringify({text:ticket,mode:mode,kitchen:kitchenTicket||'',jobId:jobId||'',at:Date.now()}));}catch(e){}
  }
  function copyTicket(ticket){
    if(!ticket)return false;
    var field=document.getElementById('gkTicketClipboard');
    if(!field)return false;
    field.hidden=false;field.value=ticket;field.focus();field.select();
    try{if(document.execCommand('copy')){field.hidden=true;printStatus('Ticket copiado. Abre Good King Impresora Compat y pulsa Pegar ticket.');return true;}}catch(e){}
    printStatus('Selecciona y copia el texto del ticket. Después abre Good King Impresora Compat.');
    return false;
  }
  function printStatus(message){
    ['gkPrintStatus','gkTestPrintStatus'].forEach(function(id){var el=document.getElementById(id);if(el){el.textContent=message;el.hidden=!message;}});
  }
  function setNativeBusy(value){
    nativeBusy=value;
    ['printSunmiCompatBtn','testSunmiCompatBtn','gkRetryClientBtn'].forEach(function(id){var el=document.getElementById(id);if(el){el.disabled=value;el.setAttribute&&el.setAttribute('aria-disabled',String(value));}});
  }
  function resetNative(message){
    clearTimeout(nativeTimer);setNativeBusy(false);nativeLeftPage=false;printStatus(message);
  }
  function nativePrint(ticket,mode,event,kitchenTicket,saleKey) {
    if(!android||nativeBusy){if(event)event.preventDefault();return;}
    if(typeof cart!=='undefined'&&cart.length){if(event)event.preventDefault();printStatus('Termina o vacía el pedido actual antes de abrir el conector.');return;}
    var url,jobId='gk-'+(saleKey||'test')+'-'+Date.now()+'-'+(++jobSequence);
    try {url=nativeUrl(ticket,mode,kitchenTicket,jobId);}
    catch(e){if(event)event.preventDefault();printStatus(e.message||'No se pudo preparar el ticket.');return;}
    nativeJob=jobId;rememberTicket(ticket,mode,'',jobId);
    setNativeBusy(true);nativeLeftPage=false;updatePrintFlow();
    printStatus('Imprimiendo…');
    nativeTimer=setTimeout(function(){
      // Chrome de algunos SUNMI no emite visibilitychange si el conector vuelve rápido.
      // Ausencia de evento no es error ni confirmación física: conservar la copia para la
      // decisión del operador (siguiente botón o cerrar), sin reenviar ni alarmar.
      if(!nativeLeftPage){resetNative('');if(currentSale&&pendingCopy){verifyCopy=true;printIssue=false;updatePrintFlow();}}
    },4500);
    // Perform navigation synchronously within the click, so Chrome retains user activation.
    // A real link is the most compatible Chrome launch path. The click is never delayed.
    try { if(event&&event.currentTarget&&event.currentTarget.tagName==='A')event.currentTarget.href=url;else window.location.href=url; }
    catch(e) {if(event)event.preventDefault();resetNative('No se pudo abrir GK Impresión.');verifyCopy=!!pendingCopy;printIssue=true;updatePrintFlow();}
  }
  function nativeVisibility(){
    if(!nativeBusy)return;
    if(document.visibilityState==='hidden'){nativeLeftPage=true;clearTimeout(nativeTimer);}
    else if(nativeLeftPage){
      resetNative('');
      if(currentSale&&pendingCopy){verifyCopy=true;updatePrintFlow();}
    }
  }
  function nativeResult(job,printed){
    if(!nativeJob||job!==nativeJob||!pendingCopy||!currentSale)return false;
    resetNative('');
    verifyCopy=true;printIssue=!printed;updatePrintFlow();return !!printed;
  }
  function chooseCopy(value){
    if(nativeBusy||verifyCopy)return;
    copyMode=value==='kitchen'||value==='client'?value:'both';printStage='client';pendingCopy='';nativeJob='';
    var field=document.getElementById('ticketCopy');if(field)field.value=copyMode;
    updatePrintFlow();
  }
  window.GKPrinting = {
    choose:choose,
    makeTicket:makeTicket,
    nativeUrl:nativeUrl,
    printerRoute:printerRoute,
    setSale:function(sale){resetNative('');printIssue=false;verifyCopy=false;pendingCopy='';nativeJob='';try{sessionStorage.removeItem('gk-print-attempt');}catch(e){}var link=document.getElementById('printSunmiCompatBtn');if(link)link.href='./printer-help.html';currentSale=JSON.parse(JSON.stringify(sale));chooseCopy('both');setTicketName('');var input=document.getElementById('gkTicketName');if(input)input.value=ticketName;if(!nativeBusy)printStatus('');},
    setTicketName:setTicketName,
    chooseCopy:chooseCopy,
    nativeResult:nativeResult,
    confirmPrinted:confirmPrinted,
    printComplete:function(){return printStage==='done';},
    finishKitchen:function(){if(printIssue){verifyCopy=false;printIssue=false;pendingCopy='';nativeJob='';printStage='done';resetNative('');updatePrintFlow();return false;}if(verifyCopy&&pendingCopy==='kitchen'){confirmPrinted();return true;}return false;},
    canLeavePrint:function(){return !nativeBusy&&(!android||(!verifyCopy&&printStage==='client')||printStage==='done'||typeof window.confirm!=='function'||window.confirm('¿Salir sin completar ambas copias de este pedido?'));},
    nativePrint:function(event){dispatchSale(event);},
    testNative:function(event){nativePrint(testTicket,printerRoute(),event);},
    nativeCompat:function(event){if(verifyCopy&&pendingCopy==='client'&&!nativeBusy&&!printIssue){confirmPrinted();dispatchSale(event,'kitchen');return;}dispatchSale(event);},
    testCompat:function(event){nativePrint(testTicket,printerRoute(),event);},
    copyCurrent:function(){if(currentSale)copyTicket(makeTicket(currentSale,android?actualCopy():copyMode,ticketName));},
    hasAndroid:android,
    isLaunching:function(){return nativeBusy;},
    print:function () {
      if(typeof window.print!=='function'){alert('La impresión web no está disponible. Utiliza el conector SUNMI autorizado si está instalado.');return;}
      try{window.print();}catch(e){alert('No se pudo abrir la impresión web. La venta registrada no cambia.');}
    }
  };
  function openPrinterDiagnosis(event){
    if(event)event.preventDefault();
    if(typeof cart!=='undefined'&&cart.length){printStatus('Termina el pedido actual antes de abrir el diagnóstico.');return;}
    window.location.href=new URL('printer-flow.html',document.baseURI).href;
  }
  document.addEventListener('DOMContentLoaded',function(){
    choose(android?'thermal':readFormat());
    var routeStatus=document.getElementById('gkPrinterRouteStatus');if(routeStatus&&android){routeStatus.hidden=false;routeStatus.textContent=routeLabel();}
    var copy=document.getElementById('ticketCopy');
    chooseCopy('both');if(copy)copy.addEventListener('change',function(){chooseCopy(copy.value);});
    var name=document.getElementById('gkTicketName');if(name)name.addEventListener('input',function(){setTicketName(name.value);});
    var mic=document.getElementById('gkNameMic'),Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(mic&&name&&Speech){mic.hidden=false;mic.addEventListener('click',function(){
      var recognition,timer,finished=false,gotResult=false;
      function finish(failed){if(finished)return;finished=true;clearTimeout(timer);mic.disabled=false;mic.textContent='🎙';if(failed){name.focus();name.placeholder='Escribe o dicta con el teclado';}}
      mic.disabled=true;mic.textContent='Escuchando…';
      try{recognition=new Speech();recognition.lang='es-BO';recognition.interimResults=false;
        recognition.onresult=function(e){if(finished)return;gotResult=true;name.value=String(e.results[0][0].transcript||'').slice(0,60);setTicketName(name.value);finish(false);};
        recognition.onerror=function(){finish(true);};
        recognition.onend=function(){finish(!gotResult);};
        timer=setTimeout(function(){finish(true);try{recognition.abort();}catch(e){}},10000);recognition.start();
      }catch(e){finish(true);}
    });}

    document.addEventListener('focusin',function(event){
      var field=event.target;if(!field||!field.matches||!field.matches('input:not([type]),input[type="text"],textarea')||field.readOnly||field.disabled||!field.id||field.id==='gkTicketName'||field.id==='gkTicketClipboard'||/auth|supabase|password|token|key/i.test(field.id)||field.getAttribute('data-gk-voice'))return;
      field.setAttribute('data-gk-voice','1');var button=document.createElement('button');button.type='button';button.className='gk-dictate';button.textContent='🎙 Dictar';button.setAttribute('aria-label','Dictar texto');
      field.insertAdjacentElement('afterend',button);
      button.onclick=function(){
        if(!Speech){field.focus();if(typeof toast==='function')toast('Usa el micrófono del teclado si está disponible.');return;}
        var recognition,timer,finished=false;
        function finish(){if(finished)return;finished=true;clearTimeout(timer);button.disabled=false;button.textContent='🎙 Dictar';}
        button.disabled=true;button.textContent='Escuchando…';
        try{recognition=new Speech();recognition.lang='es-BO';recognition.interimResults=false;recognition.onresult=function(e){if(finished)return;var value=String(e.results[0][0].transcript||'');field.value=(field.value?field.value+' ':'')+value;field.dispatchEvent(new Event('input',{bubbles:true}));finish();};recognition.onerror=function(){finish();field.focus();};recognition.onend=finish;timer=setTimeout(function(){finish();try{recognition.abort();}catch(e){}},10000);recognition.start();}catch(e){finish();field.focus();}
      };
    });
    var retry=document.getElementById('gkRetryClientBtn');if(retry)retry.addEventListener('click',retryPrinted);
    var confirm=document.getElementById('gkPrintConfirmBtn');if(confirm)confirm.addEventListener('click',confirmPrinted);
    var webPrint=document.getElementById('printBtn');if(webPrint&&android)webPrint.hidden=true;
    var help=document.getElementById('gkPrinterHelp');if(help)help.hidden=true;
    var install=document.getElementById('gkInstallPrinterBtn');if(install){install.hidden=!android;install.addEventListener('click',function(event){if(typeof cart!=='undefined'&&cart.length){event.preventDefault();printStatus('Termina el pedido antes de actualizar el conector.');}});}
    document.addEventListener('visibilitychange',nativeVisibility);
    window.addEventListener('pageshow',function(){if(nativeBusy&&nativeLeftPage)nativeVisibility();});
    window.addEventListener('focus',function(){if(nativeBusy&&nativeLeftPage&&document.visibilityState==='visible')nativeVisibility();});
    [['printSunmiCompatBtn',window.GKPrinting.nativeCompat],['testSunmiCompatBtn',openPrinterDiagnosis],['copySunmiTicketBtn',window.GKPrinting.copyCurrent]].forEach(function(pair){var el=document.getElementById(pair[0]);if(el){el.hidden=!android;el.addEventListener('click',pair[1]);}});

    updatePrintFlow();
    var field=document.getElementById('ticketFormat');
    if(field)field.addEventListener('change',function(){choose(field.value);});
    // @page is not reliably scoped by selector; use a separate stylesheet only in thermal mode.
    var page=document.createElement('style');page.id='gk-thermal-page';document.head.appendChild(page);
    function setPage(){page.textContent=format==='thermal'?'@page { size: auto; margin: 2mm; }':'';}
    setPage();if(field)field.addEventListener('change',setPage);
  });
}());

