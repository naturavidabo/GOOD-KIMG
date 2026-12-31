const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let nav=[],job=0,timers=new Map(),returned=0;
const byId={},listeners={},windows={};
function node(){return {hidden:false,disabled:false,textContent:'',value:'',addEventListener(type,fn){this[type]=fn;},classList:{toggle(){},add(){}}};}
['printSunmiCompatBtn','testSunmiCompatBtn','gkPrintStatus','gkTestPrintStatus','ticketFormat','ticketCopy','gkPrinterHelp','gkPrintStep','gkRetryClientBtn','gkPrintConfirmBtn','printDoneBtn'].forEach(id=>byId[id]=node());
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
assert.equal(g.printerRoute(),'tickets34');
g.setSale(a);g.setTicketName('Ana');g.nativeCompat();g.nativeCompat();assert.equal(nav.length,1);
assert.match(nav[0],/scheme=gkprintone;package=bo.goodking.tickets.one;/);assert.match(receipt(nav[0]),/PEDIDO 4[\s\S]*CLIENTE[\s\S]*Nombre: Ana/);assert.doesNotMatch(receipt(nav[0]),/COCINA/);assert(!nav[0].includes('S.kitchenTicket'));
const job1=receipt(nav[0],'jobId');back();assert.equal(returned,0);assert(!byId.gkPrintConfirmBtn.hidden);assert(byId.printSunmiCompatBtn.hidden);g.nativeCompat();assert.equal(nav.length,1);assert(!g.printComplete());
g.confirmPrinted();assert.match(byId.printSunmiCompatBtn.textContent,/cocina/);g.nativeCompat();assert.equal(nav.length,2);assert.match(receipt(nav[1]),/PEDIDO 4[\s\S]*COCINA/);assert.doesNotMatch(receipt(nav[1]),/CLIENTE|Nombre: Ana/);
const job2=receipt(nav[1],'jobId');assert.notEqual(job1,job2);assert.equal(g.nativeResult(job1,true),false);back();assert(!g.printComplete());g.confirmPrinted();assert(g.printComplete());assert.equal(returned,0);
// Two orders in succession, a stale activity result cannot advance a new order.
g.setSale(b);g.nativeCompat();const job3=receipt(nav[2],'jobId');assert.match(receipt(nav[2]),/PEDIDO 5[\s\S]*CLIENTE[\s\S]*Coca Cola/);assert.doesNotMatch(receipt(nav[2]),/PEDIDO 4|Hamburguesa|COCINA/);
assert.equal(g.nativeResult(job2,true),false);assert.equal(g.nativeResult(job3,true),true);g.nativeCompat();const job4=receipt(nav[3],'jobId');assert.match(receipt(nav[3]),/PEDIDO 5[\s\S]*COCINA[\s\S]*COCA COLA/);assert.equal(g.nativeResult(job4,true),true);assert(g.printComplete());assert.equal(new Set([job1,job2,job3,job4]).size,4);
g.setSale(b);g.nativeCompat();for(const [id,fn] of [...timers]){timers.delete(id);fn();}assert(!byId.gkPrintConfirmBtn.hidden);assert(!g.printComplete());assert.equal(nav.length,5);g.nativeCompat();assert.equal(nav.length,5);
byId.gkRetryClientBtn.click({preventDefault(){}});assert.equal(nav.length,6);assert.match(receipt(nav[5]),/PEDIDO 5[\s\S]*CLIENTE/);
assert.equal(returned,0);
const native=fs.readFileSync('android-gk-tickets/app/src/main/java/bo/goodking/print/PrintActivity.java','utf8');assert.match(native,/p\.enterPrinterBuffer\(true\);\s*p\.exitPrinterBuffer\(false\);/);assert.doesNotMatch(native,/exitPrinterBufferWithCallback\(true|exitPrinterBuffer\(true/);assert.match(native,/putBoolean\(requestId,true\)\.commit\(\)/);assert.match(native,/finishResult\(true\)/);
assert.match(fs.readFileSync('android-pos/app/src/main/java/bo/goodking/pos/MainActivity.java','utf8'),/nativeResult\(/);
console.log('OK: one copy per request, explicit paper confirmation, no premature close, 4→5 no bleed, stale callback rejected, retry same copy only and native direct printing.');
