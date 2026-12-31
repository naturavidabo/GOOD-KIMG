const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const ctx={navigator:{onLine:true},authContext:{businessId:'b',userId:'u',role:'admin'},authSession:{user:{id:'u'}},authRecoveryV0912:false,lastAutoPullV0913:1,window:{addEventListener(){}},db:{transaction(){}},SYNC_ADMIN_ENTITIES_V0910:new Set(),setTimeout,console,queue:[],remote:{id:'s',order_number:2,status:'confirmed',sale_items:[{id:'line'}]},membership:{business_id:'b',active:true},syncResult:{checked:true,failed:0,blocked:0}};
for(const name of ['normalizeSupabaseConfig','completeAuthentication','continueOffline','bootstrapAuthentication','openAuthRecoveryV0912','refreshStatus','confirmOpenCash','confirmCloseCash','annulSale','saveClient','saveClientTransaction','saveProduct','saveIngredient','saveInventoryAdjustment','savePurchase','saveRecipe','saveMarketItem','removeMarketItem','seedInitialIngredients','saveExpenseV08','cancelExpenseV08'])ctx[name]=()=>({});
ctx.$=()=>null;
ctx.ensureAuthSession=async()=>ctx.authSession;
ctx.pendingQueueV099=async()=>ctx.queue;
ctx.syncPendingRecords=async()=>ctx.syncResult;
ctx.supabaseClient={from(table){return {select(){return this},eq(){return this},maybeSingle:async()=>({data:table==='sales'?ctx.remote:ctx.membership,error:null})}}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('v095-online.js','utf8'),ctx);

// Verify the actual auth-gate functions with simple DOM state; network is never called while offline.
const html=fs.readFileSync('index.html','utf8');
for(const id of ['authDiagnosticBtn','authCheckUpdateBtn','authForceUpdateBtn','changeConnectionBtn'])assert(!html.includes('id="'+id+'"'),id+' must be absent');
assert(!html.includes('Usa uno de los usuarios creados en Supabase.'));
const app=fs.readFileSync('app.js','utf8');
const authFns=app.slice(app.indexOf('function setAuthPanel('),app.indexOf('function fetchWithTimeout('));
const elements={};
for(const id of ['connectionSetupForm','loginForm','authLoadingPanel','authMessage','authGate','app','gkOnlineGate','gkOnlineTitle','gkOnlineMessage','gkOnlineReconnect']){
 const classes=new Set();elements[id]={hidden:false,textContent:'',classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x),contains:x=>classes.has(x)},setAttribute(){},removeAttribute(){}};
}
const offlineCtx={navigator:{onLine:false},$:id=>elements[id]};vm.createContext(offlineCtx);
vm.runInContext(authFns,offlineCtx);vm.runInContext("showAuthGate('Inicia sesión');setAuthPanel('loginForm');",offlineCtx);
assert.equal(elements.authMessage.textContent,'Conéctese a internet.');assert(elements.loginForm.hidden&&elements.authLoadingPanel.hidden&&elements.connectionSetupForm.hidden);
offlineCtx.navigator.onLine=true;vm.runInContext("showAuthGate('Inicia sesión.');setAuthPanel('loginForm');",offlineCtx);
assert.equal(elements.authMessage.textContent,'Inicia sesión.');assert.equal(elements.loginForm.hidden,false);
ctx.$=id=>elements[id]||null;ctx.navigator.onLine=false;
vm.runInContext("showOnlineBlockV0930('Error detallado');",ctx);
assert.equal(elements.gkOnlineTitle.textContent,'Conéctese a internet.');assert(elements.gkOnlineMessage.hidden&&elements.gkOnlineReconnect.hidden);
ctx.navigator.onLine=true;vm.runInContext("showOnlineBlockV0930('Servidor inaccesible');",ctx);assert.equal(elements.gkOnlineMessage.hidden,false);assert.equal(elements.gkOnlineReconnect.hidden,false);
ctx.$=()=>null;

(async()=>{
 const run=code=>vm.runInContext(code,ctx);
 await run('onlinePreflightV0930()');
 ctx.navigator.onLine=false;await assert.rejects(run('onlinePreflightV0930()'),/Sin internet/);
 ctx.navigator.onLine=true;
 ctx.queue=[{entity:'sales',id:'previous'}];await assert.rejects(run('onlinePreflightV0930()'),/registros anteriores/);assert.equal(ctx.queue.length,1);
 ctx.queue=[];ctx.syncResult={checked:false};await assert.rejects(run("confirmRemoteSaleV0930({id:'s',orderNumber:2,items:[{}]})"),/no confirmó/);
 ctx.syncResult={checked:true,failed:0,blocked:0};
 ctx.remote.order_number=1;await assert.rejects(run("confirmRemoteSaleV0930({id:'s',orderNumber:2,items:[{}]})"),/pedido completo/);
 ctx.remote.order_number=2;await run("confirmRemoteSaleV0930({id:'s',orderNumber:2,items:[{}]})");
 ctx.membership=null;await assert.rejects(run('onlinePreflightV0930()'),/permiso/);
 console.log('OK: online only, preserves pending records, verifies membership and exact remote order before printing.');
})().catch(e=>{console.error(e);process.exitCode=1});
