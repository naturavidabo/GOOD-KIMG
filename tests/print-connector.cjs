const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const byId={},listeners={},windows={},timers=new Map();let timerId=0,nav=[],prints=0;
function node(){return {hidden:false,disabled:false,textContent:'',value:'',addEventListener(type,fn){this[type]=fn;},classList:{toggle(){},add(){}}};}
['printSunmiCompatBtn','testSunmiCompatBtn','gkPrintStatus','gkTestPrintStatus','ticketFormat','ticketCopy','gkPrinterHelp','gkPrintStep','gkRetryClientBtn'].forEach(id=>byId[id]=node());
const location={set href(value){nav.push(value);},get href(){return 'https://example.invalid/GOOD-KIMG/';}};
const document={baseURI:location.href,visibilityState:'visible',documentElement:node(),head:{appendChild(){}},createElement:node,getElementById:id=>byId[id]||null,addEventListener:(type,fn)=>listeners[type]=fn};
const sandbox={URL,document,cart:[],navigator:{userAgent:'Android 14'},localStorage:{getItem(){return null;},setItem(){}},window:{location,addEventListener:(type,fn)=>windows[type]=fn,print:()=>prints++},sessionStorage:{setItem(key,value){sandbox.savedAttempt=JSON.parse(value);}},setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);},alert(){},CSS:{supports(){return true;}}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync('compat.js','utf8'),sandbox);listeners.DOMContentLoaded();
const g=sandbox.window.GKPrinting;
const sale={id:'sale-test',orderNumber:1,items:[{name:'Hamburguesa',qty:1,price:18}],total:18,payment:'QR',createdAt:'2026-12-26T13:00:00Z',orderType:'Para llevar'};
g.setSale(sale);g.setTicketName('Ana');g.nativeCompat();g.nativeCompat();
assert.equal(nav.length,1);assert(byId.printSunmiCompatBtn.disabled);assert.match(nav[0],/package=bo.goodking.print.compat/);assert.match(decodeURIComponent(nav[0]),/CLIENTE/);assert.match(decodeURIComponent(nav[0]),/Nombre: Ana/);assert.doesNotMatch(decodeURIComponent(nav[0]),/COCINA/);
document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
assert.equal(nav.length,1);assert(!byId.printSunmiCompatBtn.disabled);assert.match(byId.gkPrintStep.textContent,/Separa/);assert.match(byId.printSunmiCompatBtn.textContent,/Imprimir cocina/);
g.nativeCompat();assert.equal(nav.length,2);assert.match(decodeURIComponent(nav[1]),/COCINA/);assert.doesNotMatch(decodeURIComponent(nav[1]),/CLIENTE|Nombre: Ana/);
document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
assert(byId.gkPrintStep.hidden);
g.setSale(sale);sandbox.cart=[{id:'draft'}];g.nativeCompat();assert.equal(nav.length,2);assert.match(byId.gkTestPrintStatus.textContent,/pedido actual/);sandbox.cart=[];
g.nativeCompat();assert.equal(nav.length,3);for(const [id,fn] of [...timers]){timers.delete(id);fn();}
assert(!byId.printSunmiCompatBtn.disabled);assert.match(byId.gkTestPrintStatus.textContent,/No se pudo confirmar/);assert.match(byId.printSunmiCompatBtn.textContent,/Imprimir cliente/);
g.chooseCopy('kitchen');const event={currentTarget:{tagName:'A'},preventDefault(){this.prevented=true;}};g.nativeCompat(event);assert.match(event.currentTarget.href,/package=bo.goodking.print.compat/);assert.match(sandbox.savedAttempt.text,/COCINA/);assert.doesNotMatch(sandbox.savedAttempt.text,/CLIENTE/);const duplicate={currentTarget:{tagName:'A'},preventDefault(){this.prevented=true;}};g.nativeCompat(duplicate);assert(duplicate.prevented);
g.print();assert.equal(prints,1);byId.testSunmiCompatBtn.click({preventDefault(){}});assert.equal(nav[nav.length-1],'https://example.invalid/GOOD-KIMG/printer-flow.html');
console.log('OK: customer first, explicit kitchen after return, no double dispatch, timeout stays on customer, optional name and selected copy.');

document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
sandbox.localStorage.getItem=key=>key==='gk-flow-printer'?'on':null;
let returned=0;byId.printDoneBtn=node();byId.printDoneBtn.click=()=>returned++;
g.setSale(sale);g.nativeCompat();
const both=decodeURIComponent(nav[nav.length-1]);assert.match(both,/package=bo.goodking.print.flow/);assert.match(both,/S.ticket=[\s\S]*CLIENTE[\s\S]*S.kitchenTicket=[\s\S]*COCINA/);
document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
assert.equal(returned,1);console.log('OK flow: both copies travel in one intent and return closes the saved-sale modal.');

sandbox.localStorage.getItem=key=>key==='gk-flow-printer'?'lite':null;
g.setSale(sale);g.nativeCompat();assert.match(decodeURIComponent(nav[nav.length-1]),/package=bo.goodking.print.flowlite[\s\S]*S.kitchenTicket=/);
console.log('OK legacy lite connector intent');

document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
sandbox.localStorage.getItem=key=>key==='gk-flow-printer'?'tickets':null;
g.setSale(sale);g.nativeCompat();assert.match(decodeURIComponent(nav[nav.length-1]),/package=bo.goodking.tickets.lite[\s\S]*S.kitchenTicket=/);
console.log('OK renamed connector package and two-copy intent');
document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
function mode(ua,values){const context={...sandbox,navigator:{userAgent:ua},localStorage:{getItem:k=>values[k]||null,setItem(){}},window:{...sandbox.window}};vm.createContext(context);vm.runInContext(fs.readFileSync('compat.js','utf8'),context);return context.window.GKPrinting;}
const sunmi=mode('Mozilla/5.0 (Linux; Android 7.1.2; V2_PRO-STLA) Chrome/55.0 Mobile',{ 'gk-flow-printer':'off' });
assert.equal(sunmi.printerRoute(),'tickets');
assert.equal(mode('Mozilla/5.0 (Linux; Android 7.1.2) Chrome/55.0 Mobile',{}).printerRoute(),'tickets');
assert.equal(mode('Android SUNMI T5921',{'gk-printer-route':'compat'}).printerRoute(),'compat');
assert.equal(mode('Android 14',{}).printerRoute(),'compat');
assert.equal(mode('Android 14',{'gk-printer-route':'tickets'}).printerRoute(),'tickets');
assert.equal(mode('Android 7.1.2 GoodKingAndroid/0.9.16',{}).printerRoute(),'compat');
const real={...sale,orderNumber:23,orderType:'Para la mesa',items:[{name:'Hamburguesa simple',qty:2,price:18},{name:'Cuarto pierna y contra',qty:1,price:26}],total:62,note:'Solo papa'};
sunmi.setSale(real);sunmi.nativeCompat();
const actual=decodeURIComponent(nav[nav.length-1]);
assert.match(actual,/scheme=gkprintlite;package=bo.goodking.tickets.lite;/);
const [client,kitchen]=actual.split(';S.kitchenTicket=');
assert.match(client,/PEDIDO 23[\s\S]*PARA LA MESA[\s\S]*2 x Hamburguesa simple[\s\S]*TOTAL: Bs 62.00/);
assert.match(kitchen,/PEDIDO 23[\s\S]*COCINA[\s\S]*INDICACIONES: Solo papa/);
assert.doesNotMatch(kitchen,/TOTAL:|Pago:/);
console.log('OK: verified SUNMI defaults to 0.3.2 despite stale flag; actual order 23 sends both copies and QR total; explicit fallback and other devices respected.');

// Consecutive saved sales on the corrected connector: completely different
// receipt contents and unique Android job IDs, even if the first UI never returned.
const sync=mode('Android SUNMI V2',{'gk-printer-route':'tickets33'});
assert.equal(sync.printerRoute(),'tickets33');
const aSale={...sale,id:'order-a',orderNumber:901,items:[{name:'Pollo',qty:1,price:17}],total:17};
const bSale={...sale,id:'order-b',orderNumber:902,items:[{name:'Lomo montado',qty:2,price:28}],total:56};
sync.setSale(aSale);sync.nativeCompat();
const firstIntent=nav[nav.length-1];
sync.setSale(bSale);sync.nativeCompat();
const nextIntent=nav[nav.length-1];
function extra(intent,key){return decodeURIComponent(intent.split(';S.'+key+'=')[1].split(';')[0]);}
assert.notEqual(extra(firstIntent,'jobId'),extra(nextIntent,'jobId'));
assert.match(nextIntent,/scheme=gkprintsync;package=bo.goodking.tickets.sync;/);
assert.match(extra(firstIntent,'ticket'),/PEDIDO 901[\s\S]*CLIENTE[\s\S]*Pollo/);
assert.match(extra(firstIntent,'kitchenTicket'),/PEDIDO 901[\s\S]*COCINA/);
assert.match(extra(nextIntent,'ticket'),/PEDIDO 902[\s\S]*CLIENTE[\s\S]*Lomo montado[\s\S]*Bs 56.00/);
assert.match(extra(nextIntent,'kitchenTicket'),/PEDIDO 902[\s\S]*COCINA[\s\S]*LOMO MONTADO/);
assert.doesNotMatch(decodeURIComponent(nextIntent),/PEDIDO 901|Pollo/);
const nativeSource=fs.readFileSync('android-gk-tickets/app/src/main/java/bo/goodking/print/PrintActivity.java','utf8');
assert.match(nativeSource,/p\.enterPrinterBuffer\(true\);[\s\S]*p\.printBitmap\(bitmap,enqueue\);[\s\S]*p\.lineWrap\(3,enqueue\);[\s\S]*p\.exitPrinterBufferWithCallback\(true,result\);/);
assert.doesNotMatch(nativeSource,/onRunResult\(boolean ok\)[^\n]*complete\(attempt,ok\)/);
assert.match(nativeSource,/onNewIntent\(Intent intent\)/);
console.log('OK regression: orders 901 and 902, four distinct correct receipts, fresh intent and transaction per receipt.');
