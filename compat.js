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
  var currentSale = null;
  var copyMode='both';
  var format;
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
  function makeTicket(sale,mode) {
    mode=mode||'both';
    var number=clean(sale.orderNumber), lines=[], sep='--------------------------------';
    var date=new Date(sale.createdAt);
    var dateText=isNaN(date.getTime())?'':date.toLocaleString('es-BO');
    function addHeader(copy){
      lines.push('GOOD KING',copy+' | PEDIDO '+number,dateText,clean(sale.orderType),sep);
      if(sale.status==='cancelled')lines.push('*** VENTA ANULADA ***');
    }
    if(mode!=='client'){
    addHeader('COCINA');
    (sale.items||[]).forEach(function(item){lines.push(clean(item.qty)+' x '+clean(item.name));});
    if(sale.note)lines.push('Indicaciones: '+clean(sale.note));
    lines.push(sep,'','');
    }
    if(mode!=='kitchen'){
    addHeader('CLIENTE');
    (sale.items||[]).forEach(function(item){lines.push(clean(item.qty)+' x '+clean(item.name),amount(Number(item.qty)*Number(item.price)));});
    lines.push(sep,'TOTAL: '+amount(sale.total),'Pago: '+clean(sale.payment));
    if(sale.payment==='Efectivo'&&sale.receivedAmount!=null)lines.push('Recibido: '+amount(sale.receivedAmount));
    if(sale.payment==='Efectivo'&&sale.changeAmount!=null)lines.push('Cambio: '+amount(sale.changeAmount));
    lines.push('Gracias por su compra','','');
    }
    return lines.join('\n');
  }
  var testTicket='GOOD KING\nPrueba de impresora 58 mm\n--------------------------------\n01234567890123456789012345678901\nImpresion correcta si se lee todo.\n';
  // Explicit Android intent. Chrome can fall back to a local help page, never a blank URL.
  var nativeBusy=false, nativeTimer=null, nativeLeftPage=false;
  // The compatibility APK has its own package, avoiding a signature conflict
  // with a previously installed debug connector. No automatic second attempt.
  function nativeUrl(ticket,mode) {
    if(typeof ticket!=='string'||!ticket.trim()||ticket.length>7000)throw new Error('Ticket vacío o demasiado largo.');
    var fallback=new URL('printer-help.html',document.baseURI).href;
    var compatible=mode==='compat',scheme=compatible?'goodkingprint':'goodking',pkg=compatible?'bo.goodking.print.compat':'bo.goodking.print';
    return 'intent://print/#Intent;scheme='+scheme+';package='+pkg+';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.ticket='+encodeURIComponent(ticket)+';S.browser_fallback_url='+encodeURIComponent(fallback)+';end';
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
    ['printSunmiBtn','testSunmiBtn','printSunmiCompatBtn','testSunmiCompatBtn'].forEach(function(id){var el=document.getElementById(id);if(el){el.disabled=value;el.setAttribute&&el.setAttribute('aria-disabled',String(value));}});
  }
  function resetNative(message){
    clearTimeout(nativeTimer);setNativeBusy(false);nativeLeftPage=false;printStatus(message);
  }
  function nativePrint(ticket,mode,event) {
    if(!android||nativeBusy){if(event)event.preventDefault();return;}
    if(typeof cart!=='undefined'&&cart.length){if(event)event.preventDefault();printStatus('Termina o vacía el pedido actual antes de abrir el conector.');return;}
    var url;
    try {url=nativeUrl(ticket,mode);}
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
    else if(nativeLeftPage)resetNative('De regreso en Good King. Verifica el papel antes de reimprimir; el pedido ya está guardado.');
  }
  function chooseCopy(value){
    copyMode=value==='kitchen'||value==='client'?value:'both';
    document.documentElement.classList.toggle('gk-copy-kitchen',copyMode==='kitchen');
    document.documentElement.classList.toggle('gk-copy-client',copyMode==='client');
    var field=document.getElementById('ticketCopy');
    if(field)field.value=copyMode;
    try{localStorage.setItem('gk-print-copy',copyMode);}catch(e){}
  }
  window.GKPrinting = {
    choose:choose,
    makeTicket:makeTicket,
    nativeUrl:nativeUrl,
    setSale:function(sale){currentSale=sale;if(!nativeBusy)printStatus('');},
    chooseCopy:chooseCopy,
    nativePrint:function(event){if(currentSale)nativePrint(makeTicket(currentSale,copyMode),'legacy',event);else if(event)event.preventDefault();},
    testNative:function(event){nativePrint(testTicket,'legacy',event);},
    nativeCompat:function(event){if(currentSale)nativePrint(makeTicket(currentSale,copyMode),'compat',event);else if(event)event.preventDefault();},
    testCompat:function(event){nativePrint(testTicket,'compat',event);},
    copyCurrent:function(){if(currentSale)copyTicket(makeTicket(currentSale,copyMode));},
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
    window.location.href=new URL('printer-setup.html',document.baseURI).href;
  }
  document.addEventListener('DOMContentLoaded',function(){
    choose(readFormat());
    var copy=document.getElementById('ticketCopy');
    var preferred='both';try{preferred=localStorage.getItem('gk-print-copy')||'both';}catch(e){}
    chooseCopy(preferred);if(copy)copy.addEventListener('change',function(){chooseCopy(copy.value);});
    var nativeButton=document.getElementById('printSunmiBtn'),testButton=document.getElementById('testSunmiBtn');
    var help=document.getElementById('gkPrinterHelp');if(help)help.hidden=!android;
    var install=document.getElementById('gkInstallPrinterBtn');if(install)install.hidden=!android;
    document.addEventListener('visibilitychange',nativeVisibility);
    window.addEventListener('pageshow',function(){if(nativeBusy&&nativeLeftPage)nativeVisibility();});
    if(nativeButton){nativeButton.hidden=!android;nativeButton.addEventListener('click',window.GKPrinting.nativePrint);}
    if(testButton){testButton.hidden=!android;testButton.addEventListener('click',openPrinterDiagnosis);}
    [['printSunmiCompatBtn',window.GKPrinting.nativeCompat],['testSunmiCompatBtn',openPrinterDiagnosis],['copySunmiTicketBtn',window.GKPrinting.copyCurrent]].forEach(function(pair){var el=document.getElementById(pair[0]);if(el){el.hidden=!android;el.addEventListener('click',pair[1]);}});

    var field=document.getElementById('ticketFormat');
    if(field)field.addEventListener('change',function(){choose(field.value);});
    // @page is not reliably scoped by selector; use a separate stylesheet only in thermal mode.
    var page=document.createElement('style');page.id='gk-thermal-page';document.head.appendChild(page);
    function setPage(){page.textContent=format==='thermal'?'@page { size: auto; margin: 2mm; }':'';}
    setPage();if(field)field.addEventListener('change',setPage);
  });
}());
