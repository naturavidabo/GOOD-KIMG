const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), acorn=require('acorn');
const source=fs.readFileSync('receiver.js','utf8');
const html=fs.readFileSync('android-gk-receiver/app/src/main/assets/receiver.html','utf8');
acorn.parse(html.match(/<script>([\s\S]+)<\/script>/)[1],{ecmaVersion:2017});
assert(html.includes("connect-src https://iufpbpwkvrrvbolfnptw.supabase.co"));
const scene={id:'11111111-1111-4111-8111-111111111111',orderNumber:27,createdAt:'2026-12-31T12:00:00Z',orderType:'Para llevar',payment:'QR',total:32,items:[{name:'Pollo',qty:1,price:32}]};
const jobs=['client','kitchen'].map((copy,i)=>({id:'22222222-2222-4222-8222-22222222222'+i,sale_id:scene.id,copy,snapshot:scene,status:'queued'}));
const labels={}, timers=[], submitted=[], acknowledged=[], state=new Map(), memory=new Map();let ackLost=false;
const el=id=>labels[id]||(labels[id]={hidden:false,disabled:false,textContent:'',value:''});
const rpc=async(name,args)=>{
 if(name.includes('mode'))return {data:{enabled:args.p_enabled}};
 if(name.includes('poll')){let j=jobs.find(x=>x.status!=='confirmed');let fresh=j?.status==='queued';if(j&&args.p_claim)j.status='printing';return {data:{enabled:true,job:args.p_claim?j:null,fresh}};}
 if(name.includes('confirm')){let j=jobs.find(x=>x.id===args.p_job);if(j.copy==='client'&&!ackLost){ackLost=true;return {error:new Error('lost response')};}j.status='confirmed';acknowledged.push(j.copy);return {data:{confirmed:true}};}
 throw Error(name);
};
const table={select(){return this},eq(){return this},maybeSingle:async()=>({data:{business_id:'biz'}}),upsert:async()=>({})};
const native={ready:()=>true,result:id=>state.get(id)||'none',submit:(id,ticket,order,copy)=>{assert.equal(state.get(id),undefined);state.set(id,'accepted');submitted.push({id,ticket,order,copy});return 'accepted';},resetAfterReview(){throw Error('unexpected replay')}};
const sandbox={window:{GKReceiverNative:native,GOOD_KING_CONFIG:{},supabase:{createClient:()=>({rpc,from:()=>table,auth:{getSession:async()=>({data:{session:{user:{id:'user'}}}})}})},GKPrinting:{makeTicket:(sale,copy)=>sale.id+' '+sale.orderNumber+' '+copy}},document:{getElementById:el},crypto:require('node:crypto').webcrypto,localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},setTimeout(fn){timers.push(fn);return timers.length;},clearTimeout(){},console};
vm.createContext(sandbox);vm.runInContext(source,sandbox);
(async()=>{
 await new Promise(setImmediate);
 assert.equal(el('controls').hidden,false);
 await el('toggle').onclick();
 await new Promise(setImmediate);
 assert.equal(submitted.length,1);assert.equal(submitted[0].copy,'CLIENTE');assert.equal(acknowledged.length,0);
 // Recovery from a lost acknowledgement uses the durable receipt rather than resending.
 await timers.shift()();await new Promise(setImmediate);
 assert.equal(submitted.length,1);assert.deepEqual(acknowledged,['client']);
 await timers.shift()();await new Promise(setImmediate);
 assert.equal(submitted.length,2);assert.equal(submitted[1].copy,'COCINA');assert.equal(submitted[1].order,'27');assert.deepEqual(acknowledged,['client','kitchen']);
 console.log('OK receiver: stable job IDs, client then kitchen, lost acknowledgement never duplicates paper.');
 const app=fs.readFileSync('app.js','utf8'), remote=fs.readFileSync('v099-remote-print.js','utf8');
 assert(app.includes("client.rpc('gk_commit_sale_v0937'"));assert(app.includes('orderNumber:Number(data.order_number)'));
 assert(remote.includes("rpc('gk_print_enqueue_v0937'"));assert(remote.includes("if(!remoteModeV0946()||sale.status!=='confirmed')return"));
 const java=fs.readFileSync('android-gk-receiver/app/src/main/java/bo/goodking/receiver/ReceiverActivity.java','utf8');
 assert(java.indexOf('putString(id,"attempted").commit()')<java.indexOf('p.printBitmap(bitmap,intermediate)'));
 assert(java.includes('p.lineWrap(3,callback)'));assert(java.includes('if(!prior.equals("none"))return prior'));
 console.log('OK separate direct flow, server-assigned numbering, durable native attempt before printer I/O.');
})().catch(e=>{console.error(e);process.exitCode=1;});

;(async()=>{
 const elements=new Map(),store=new Map(),sent=[];let finishSend;let directCalls=0;
 function ui(id){if(!elements.has(id))elements.set(id,{hidden:false,disabled:false,textContent:'',classList:{add(){},remove(){}},setAttribute(){},addEventListener(){}});return elements.get(id)}
 const sender={
  authContext:{businessId:'biz'},authSession:{},navigator:{onLine:true},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  $:ui,showPrint(){directCalls++},document:{addEventListener(){}},toast(){},getDeviceId:async()=> 'phone',registerRemoteDevice:async()=>{},
  supabaseClient:{rpc:async(name,args)=>{if(name.includes('status'))return {data:{receiver:{online:true},jobs:[]}};sent.push(args);return new Promise(resolve=>{finishSend=()=>resolve({data:{jobs:[{copy:'client',status:'queued'},{copy:'kitchen',status:'queued'}]}})});}}
 };vm.createContext(sender);vm.runInContext(fs.readFileSync('v099-remote-print.js','utf8'),sender);sender.sale=scene;
 vm.runInContext("showPrint({...sale,status:'confirmed'})",sender);assert.equal(directCalls,1);assert.equal(ui('gkRemoteSend').hidden,true);
 await vm.runInContext('toggleRemoteV0946()',sender);
 vm.runInContext("showPrint({...sale,status:'confirmed'})",sender);assert.equal(ui('gkRemoteSend').hidden,false);
 const one=vm.runInContext('sendRemoteV0946()',sender);const two=vm.runInContext('sendRemoteV0946()',sender);await new Promise(setImmediate);assert.equal(sent.length,1);assert.equal(sent[0].p_sale,scene.id);finishSend();await Promise.all([one,two]);assert.equal(ui('gkRemoteSend').hidden,true);assert.equal(ui('printDoneBtn').textContent,'Seguir vendiendo');
 console.log('OK sender: direct default, explicit enable, one remote request despite rapid duplicate taps.');
})().catch(e=>{console.error(e);process.exitCode=1;});
