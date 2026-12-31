const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let nav=[],job=0,timers=new Map(),returned=0;
const byId={},listeners={},windows={};
function node(){return {hidden:false,disabled:false,textContent:'',value:'',addEventListener(type,fn){this[type]=fn;},classList:{toggle(){},add(){}}};}
['printSunmiCompatBtn','testSunmiCompatBtn','gkPrintStatus','gkTestPrintStatus','ticketFormat','ticketCopy','gkPrinterHelp','gkPrintStep','gkRetryClientBtn','gkPrintConfirmBtn','printDoneBtn','dismissPrint'].forEach(id=>byId[id]=node());
byId.printDoneBtn.click=()=>returned++;
const location={set href(v){nav.push(v)},get href(){return 'https://example.invalid/GOOD-KIMG/'}};
const document={baseURI:location.href,visibilityState:'visible',documentElement:node(),head:{appendChild(){}},createElement:node,getElementById:id=>byId[id]||null,addEventListener:(type,fn)=>listeners[type]=fn};
const sandbox={URL,document,cart:[],navigator:{userAgent:'Android SUNMI V2'},localStorage:{getItem(){return null;},setItem(){}},window:{location,addEventListener:(type,fn)=>windows[type]=fn,confirm:()=>true},sessionStorage:{setItem(k,v){sandbox.attempt=JSON.parse(v)},removeItem(){}},setTimeout(fn){timers.set(++job,fn);return job;},clearTimeout(id){timers.delete(id);},alert(){},CSS:{supports(){return true;}}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync('compat.js','utf8'),sandbox);listeners.DOMContentLoaded();
const g=sandbox.window.GKPrinting;
const a={id:'sale-a',orderNumber:4,items:[{name:'Hamburguesa',qty:1,price:18}],total:18,payment:'QR',createdAt:'2026-12-30T23:26:00Z',orderType:'Para la mesa'};
const b={...a,id:'sale-b',orderNumber:5,items:[{name:'Coca Cola',qty:2,price:3}],total:6};
function receipt(intent,key='ticket'){return decodeURIComponent(intent.split(';S.'+key+'=')[1].split(';')[0]);}
function back(){document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();}
assert.equal(g.printerRoute(),'tickets37');
g.setSale(a);
a.items[0].name='MUTADO';
g.nativeCompat();g.nativeCompat();assert.equal(nav.length,1);
assert.match(nav[0],/scheme=gkprintclean;package=bo.goodking.tickets.clean;/);
assert.match(receipt(nav[0]),/PEDIDO 4[\s\S]*CLIENTE[\s\S]*Hamburguesa/);
assert.equal(receipt(nav[0],'order'),'4');assert.equal(receipt(nav[0],'copy'),'CLIENTE');
assert.doesNotMatch(receipt(nav[0]),/COCINA|MUTADO/);assert(!nav[0].includes('S.kitchenTicket'));
const job1=receipt(nav[0],'jobId');back();assert.equal(returned,0);assert(byId.gkPrintConfirmBtn.hidden);assert(!byId.printSunmiCompatBtn.hidden);assert.equal(byId.printSunmiCompatBtn.textContent,'Imprimir cocina');assert(!g.printComplete());
// The kitchen button is itself the operator's check that the client paper is correct.
g.nativeCompat();g.nativeCompat();assert.equal(nav.length,2);assert.match(receipt(nav[1]),/PEDIDO 4[\s\S]*COCINA[\s\S]*HAMBURGUESA/);assert.doesNotMatch(receipt(nav[1]),/CLIENTE|MUTADO/);
const job2=receipt(nav[1],'jobId');assert.notEqual(job1,job2);assert.equal(g.nativeResult(job1,true),false);back();assert(!g.printComplete());assert.equal(byId.printDoneBtn.textContent,'Seguir vendiendo');assert.equal(byId.printDoneBtn.hidden,false,'Seguir vendiendo MUST be visible after kitchen');assert(byId.gkRetryClientBtn.hidden);assert(byId.gkPrinterHelp.hidden);assert(g.finishKitchen());assert(g.printComplete());
g.setSale(b);g.nativeCompat();const job3=receipt(nav[2],'jobId');assert.match(receipt(nav[2]),/PEDIDO 5[\s\S]*CLIENTE[\s\S]*Coca Cola/);assert.doesNotMatch(receipt(nav[2]),/PEDIDO 4|Hamburguesa|COCINA/);
assert.equal(g.nativeResult(job2,true),false);assert.equal(g.nativeResult(job3,true),true);assert(!g.printComplete());g.nativeCompat();const job4=receipt(nav[3],'jobId');assert.match(receipt(nav[3]),/PEDIDO 5[\s\S]*COCINA[\s\S]*COCA COLA/);assert.equal(g.nativeResult(job4,true),true);assert(!g.printComplete());g.finishKitchen();assert(g.printComplete());assert.equal(new Set([job1,job2,job3,job4]).size,4);
g.setSale(b);g.nativeCompat();for(const [id,fn] of [...timers]){timers.delete(id);fn();}
assert(byId.gkPrintConfirmBtn.hidden);assert(!g.printComplete());assert.equal(nav.length,5);
assert(!byId.printSunmiCompatBtn.hidden,'missing visibility event is not a known failure');assert.equal(byId.printSunmiCompatBtn.textContent,'Imprimir cocina');assert(byId.gkPrintStatus.hidden&&byId.gkPrintStep.hidden,'no false error after timeout');assert.equal(nav.length,5,'timeout must not trigger another job');
const job5=receipt(nav[4],'jobId');assert.equal(g.nativeResult(job5,false),false);assert(byId.printSunmiCompatBtn.hidden,'explicit known failure still blocks kitchen');assert(!byId.printDoneBtn.hidden,'can leave known failing print');g.finishKitchen();assert.equal(nav.length,5);assert(g.printComplete());
assert.equal(returned,0);
const native=fs.readFileSync('android-gk-tickets/app/src/main/java/bo/goodking/print/PrintActivity.java','utf8');
assert.doesNotMatch(native,/p\.(enterPrinterBuffer|exitPrinterBuffer|commitPrinterBuffer)/);
assert.match(native,/putBoolean\(requestId,true\)\.commit\(\)/);assert.match(native,/finishResult\(true\)/);
assert.match(native,/!kindName.equals\(expectedCopy\)/);
assert.match(native,/p\.printBitmap\(bitmap,intermediate\);p\.printText\("\\n"\+finalLine\+"\\n",intermediate\);\}\s*p\.lineWrap\(3,callback\);/);
assert.match(native,/output.substring\(0,lastBreak\)/);assert.match(native,/output.substring\(lastBreak\+1\)/);assert(!native.includes("FIN PEDIDO"));assert(!native.includes("Sí, salió el ticket"));assert(!native.includes("No salió · reintentar"));
assert.doesNotMatch(native,/PEDIDO 9000/);
assert.match(native,/Sacar papel pendiente/);
const manifest=fs.readFileSync('android-gk-tickets/app/src/main/AndroidManifest.xml','utf8');
assert.match(manifest,/launchMode="standard"/);assert.match(manifest,/gkprintclean/);
assert(!fs.readFileSync('index.html','utf8').includes('id="gkTicketName"'));
assert.match(fs.readFileSync('android-pos/app/src/main/java/bo/goodking/pos/MainActivity.java','utf8'),/nativeResult\(/);
console.log('OK: frozen payload, correct 4→5 client/kitchen identities, no extra confirmation, duplicate clicks/stale callbacks rejected, incorrect-paper stop, no shared buffer transaction.');
