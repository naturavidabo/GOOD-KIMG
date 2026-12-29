const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const byId={},listeners={},windows={},timers=new Map();let timerId=0,nav=[],prints=0;
function node(){return {hidden:false,disabled:false,textContent:'',value:'',addEventListener(type,fn){this[type]=fn;},classList:{toggle(){},add(){}}};}
['printSunmiBtn','testSunmiBtn','gkPrintStatus','gkTestPrintStatus','ticketFormat','ticketCopy','gkPrinterHelp'].forEach(id=>byId[id]=node());
const location={set href(value){nav.push(value);},get href(){return 'https://example.invalid/GOOD-KIMG/';}};
const document={baseURI:location.href,visibilityState:'visible',documentElement:node(),head:{appendChild(){}},createElement:node,getElementById:id=>byId[id]||null,addEventListener:(type,fn)=>listeners[type]=fn};
const sandbox={URL,document,cart:[],navigator:{userAgent:'Android SUNMI T5921'},localStorage:{getItem(){return null;},setItem(){}},window:{location,addEventListener:(type,fn)=>windows[type]=fn,print:()=>prints++},sessionStorage:{setItem(key,value){sandbox.savedAttempt=JSON.parse(value);}},setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);},alert(){},CSS:{supports(){return true;}}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync('compat.js','utf8'),sandbox);listeners.DOMContentLoaded();
const g=sandbox.window.GKPrinting;
const sale={id:'sale-test',orderNumber:1,items:[{name:'Hamburguesa',qty:1,price:18}],total:18,payment:'QR',createdAt:'2026-12-26T13:00:00Z',orderType:'Para llevar'};
g.setSale(sale);g.chooseCopy('kitchen');g.nativePrint();g.nativePrint();
assert.equal(nav.length,1);assert(byId.printSunmiBtn.disabled);assert.match(nav[0],/browser_fallback_url=/);assert.match(decodeURIComponent(nav[0]),/COCINA/);assert.doesNotMatch(decodeURIComponent(nav[0]),/CLIENTE/);
document.visibilityState='hidden';listeners.visibilitychange();document.visibilityState='visible';listeners.visibilitychange();
assert(!byId.printSunmiBtn.disabled);assert.match(byId.gkPrintStatus.textContent,/Verifica el papel/);
sandbox.cart=[{id:'draft'}];g.testNative();assert.equal(nav.length,1);assert.match(byId.gkTestPrintStatus.textContent,/pedido actual/);sandbox.cart=[];
g.testNative();assert.equal(nav.length,2);for(const [id,fn] of [...timers]){timers.delete(id);fn();}
assert(!byId.testSunmiBtn.disabled);assert.match(byId.gkTestPrintStatus.textContent,/No se pudo confirmar/);
g.print();assert.equal(prints,1);assert.equal(nav.length,2);
const event={currentTarget:{tagName:'A'},preventDefault(){this.prevented=true;}};g.nativeCompat(event);assert.match(event.currentTarget.href,/package=bo.goodking.print.compat/);assert.equal(nav.length,2);assert.match(sandbox.savedAttempt.text,/COCINA/);assert.doesNotMatch(sandbox.savedAttempt.text,/CLIENTE/);const duplicate={currentTarget:{tagName:'A'},preventDefault(){this.prevented=true;}};g.nativeCompat(duplicate);assert(duplicate.prevented);
byId.testSunmiBtn.click({preventDefault(){}});assert.equal(nav[nav.length-1],'https://example.invalid/GOOD-KIMG/printer-setup.html');
console.log('OK: intent fallback, no double dispatch, user gesture, return/timeout, cart protection, selected copy, web print.');
