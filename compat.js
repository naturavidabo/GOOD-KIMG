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
  document.documentElement.classList.toggle('gk-native-pos',android);
  var currentSale = null;
  var copyMode='both';
  var format,printStage='client',pendingCopy='',ticketName='';
  var styledPrinter=false;try{styledPrinter=!/GoodKingAndroid/i.test(navigator.userAgent)&&localStorage.getItem('gk-styled-printer')==='on';}catch(e){}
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
    var main=document.getElementById('printSunmiCompatBtn'),retry=document.getElementById('gkRetryClientBtn'),step=document.getElementById('gkPrintStep');
    if(main)main.textContent=copyMode==='both'?(printStage==='cut'?'Imprimir cocina':printStage==='done'?'Reimprimir cocina':'Imprimir cliente'):(copyMode==='client'?'Imprimir cliente':'Imprimir cocina');
    if(retry)retry.hidden=!(android&&copyMode==='both'&&printStage!=='client');
    var done=document.getElementById('printDoneBtn');if(done)done.textContent=printStage==='client'?'Listo sin imprimir':'Seguir vendiendo';
    var nameRow=document.querySelector?document.querySelector('.gk-ticket-name'):null;if(nameRow)nameRow.hidden=android&&printStage!=='client';
    if(step){step.hidden=!android||printStage!=='cut';step.textContent=printStage==='cut'?'Separa el papel del cliente.':'';}
    var selected=android?actualCopy():copyMode;
    document.documentElement.classList.toggle('gk-copy-kitchen',selected==='kitchen');
    document.documentElement.classList.toggle('gk-copy-client',selected==='client');
  }
  function setTicketName(value){ticketName=clean(value).slice(0,60);var node=document.getElementById('gkTicketNamePreview');if(node){node.textContent=ticketName?'Nombre: '+ticketName:'';node.hidden=!ticketName;}}
  function dispatchSale(event,selected){
    if(!currentSale){if(event)event.preventDefault();return;}
    if(nativeBusy){if(event)event.preventDefault();return;}
    try{styledPrinter=!/GoodKingAndroid/i.test(navigator.userAgent)&&localStorage.getItem('gk-styled-printer')==='on';}catch(e){}
    pendingCopy=selected||actualCopy();
    var flow='',pref='';try{pref=localStorage.getItem('gk-flow-printer');if(!/GoodKingAndroid/i.test(navigator.userAgent))flow=pref==='tickets'?'tickets':pref==='lite'?'flowlite':pref==='on'?'flow':'';}catch(e){}
    if(flow){
      var first=makeTicket(currentSale,pendingCopy,ticketName),second=!selected&&copyMode==='both'&&printStage==='client'?makeTicket(currentSale,'kitchen',ticketName):'';
      if(encodeURIComponent(first).length+encodeURIComponent(second).length<10000){pendingCopy='flow';nativePrint(first,flow,event,second);return;}
    }
    nativePrint(makeTicket(currentSale,pendingCopy,ticketName),styledPrinter?'styled':'compat',event);
  }
  var testTicket='GOOD KING\nPrueba de impresora 58 mm\n--------------------------------\n01234567890123456789012345678901\nImpresion correcta si se lee todo.\n';
  // Explicit Android intent. Chrome can fall back to a local help page, never a blank URL.
  var nativeBusy=false, nativeTimer=null, nativeLeftPage=false;
  // The compatibility APK has its own package, avoiding a signature conflict
  // with a previously installed debug connector. No automatic second attempt.
  function nativeUrl(ticket,mode,kitchenTicket) {
    if(typeof ticket!=='string'||!ticket.trim()||ticket.length>7000)throw new Error('Ticket vacío o demasiado largo.');
    var fallback=new URL('printer-help.html',document.baseURI).href;
    var enhanced=mode==='styled',tickets=mode==='tickets',lite=mode==='flowlite',flow=tickets||lite||mode==='flow',scheme=tickets?'gkprintlite':lite?'goodkingflowlite':flow?'goodkingflow':enhanced?'goodkingformat':'goodkingprint',pkg=tickets?'bo.goodking.tickets.lite':lite?'bo.goodking.print.flowlite':flow?'bo.goodking.print.flow':enhanced?'bo.goodking.print.format':'bo.goodking.print.compat';
    return 'intent://print/#Intent;scheme='+scheme+';package='+pkg+';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.ticket='+encodeURIComponent(ticket)+(flow&&kitchenTicket?';S.kitchenTicket='+encodeURIComponent(kitchenTicket):'')+';S.browser_fallback_url='+encodeURIComponent(fallback)+';end';
  }
  function rememberTicket(ticket){
    try{sessionStorage.setItem('gk-print-attempt',JSON.stringify({text:ticket,at:Date.now()}));}catch(e){}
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
  function nativePrint(ticket,mode,event,kitchenTicket) {
    if(!android||nativeBusy){if(event)event.preventDefault();return;}
    if(typeof cart!=='undefined'&&cart.length){if(event)event.preventDefault();printStatus('Termina o vacía el pedido actual antes de abrir el conector.');return;}
    var url;
    try {url=nativeUrl(ticket,mode,kitchenTicket);}
    catch(e){if(event)event.preventDefault();printStatus(e.message||'No se pudo preparar el ticket.');return;}
    rememberTicket(ticket);
    setNativeBusy(true);nativeLeftPage=false;
    printStatus('Abriendo Good King Impresora… Confirma allí. No se volverá a enviar automáticamente.');
    nativeTimer=setTimeout(function(){
      if(!nativeLeftPage)resetNative('No se pudo confirmar la apertura. Comprueba Good King Impresora o utiliza la ayuda.');
    },4500);
    // Perform navigation synchronously within the click, so Chrome retains user activation.
    // A real link is the most compatible Chrome launch path. The click is never delayed.
    try { if(event&&event.currentTarget&&event.currentTarget.tagName==='A')event.currentTarget.href=url;else window.location.href=url; }
    catch(e) {resetNative('No se pudo abrir Good King Impresora. Revisa la ayuda.');}
  }
  function nativeVisibility(){
    if(!nativeBusy)return;
    if(document.visibilityState==='hidden'){nativeLeftPage=true;clearTimeout(nativeTimer);}
    else if(nativeLeftPage){
      if(pendingCopy==='flow'){pendingCopy='';resetNative('');var done=document.getElementById('printDoneBtn');if(done)done.click();return;}
      if(copyMode==='both'&&pendingCopy==='client')printStage='cut';else if(copyMode==='both'&&pendingCopy==='kitchen')printStage='done';
      pendingCopy='';updatePrintFlow();resetNative('');
    }
  }
  function chooseCopy(value){
    copyMode=value==='kitchen'||value==='client'?value:'both';printStage='client';pendingCopy='';
    var field=document.getElementById('ticketCopy');if(field)field.value=copyMode;
    updatePrintFlow();
  }
  window.GKPrinting = {
    choose:choose,
    makeTicket:makeTicket,
    nativeUrl:nativeUrl,
    setSale:function(sale){currentSale=sale;chooseCopy('both');setTicketName(sale.customerName||sale.clientName||'');var input=document.getElementById('gkTicketName');if(input)input.value=ticketName;if(!nativeBusy)printStatus('');},
    setTicketName:setTicketName,
    chooseCopy:chooseCopy,
    nativePrint:function(event){dispatchSale(event);},
    testNative:function(event){nativePrint(testTicket,'compat',event);},
    nativeCompat:function(event){dispatchSale(event);},
    testCompat:function(event){nativePrint(testTicket,'compat',event);},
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

    var retry=document.getElementById('gkRetryClientBtn');if(retry)retry.addEventListener('click',function(event){dispatchSale(event,'client');});
    var webPrint=document.getElementById('printBtn');if(webPrint&&android)webPrint.hidden=true;
    var help=document.getElementById('gkPrinterHelp');if(help)help.hidden=!android;
    var install=document.getElementById('gkInstallPrinterBtn');if(install){install.hidden=!android;install.addEventListener('click',function(event){if(typeof cart!=='undefined'&&cart.length){event.preventDefault();printStatus('Termina el pedido antes de actualizar el conector.');}});}
    document.addEventListener('visibilitychange',nativeVisibility);
    window.addEventListener('pageshow',function(){if(nativeBusy&&nativeLeftPage)nativeVisibility();});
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
