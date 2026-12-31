const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),acorn=require('acorn');
const html=fs.readFileSync('android-gk-receiver/app/src/main/assets/receiver.html','utf8'), bundle=html.match(/<script>([\s\S]+)<\/script>/)[1];
acorn.parse(bundle,{ecmaVersion:2017});assert(html.includes("connect-src https://iufpbpwkvrrvbolfnptw.supabase.co"));
const scene=(id,order,name)=>({id,orderNumber:order,createdAt:'2026-12-31T12:00:00Z',orderType:'Para llevar',payment:'QR',total:32,items:[{name,qty:1,price:32}]});
const a=scene('11111111-1111-4111-8111-111111111111',27,'Pollo'),b=scene('11111111-1111-4111-8111-111111111112',28,'Mini');
const jobs=[a,b].flatMap((sale,k)=>['client','kitchen'].map((copy,i)=>({id:'22222222-2222-4222-8222-22222222222'+(k*2+i),sale_id:sale.id,copy,snapshot:sale,status:'queued'})));
const flush=async()=>{for(let i=0;i<6;i++)await new Promise(setImmediate)};
function el(){return {hidden:false,disabled:false,textContent:'',value:'',type:'password',classList:{toggle(){},add(){},remove(){}},setAttribute(){},addEventListener(){}}}
(async()=>{
 const labels={},timers=new Map(),submitted=[],acked=[],state=new Map(),storage=new Map(),requests=[];let n=0,ackLost=false,loginCount=0,enabled=false;
 const by=id=>labels[id]||(labels[id]=el());
 const user={id:'33333333-3333-4333-8333-333333333333',email:'user@example.test'};
 const resp=(data,status=200)=>({ok:status<400,status,statusText:'test',text:async()=>JSON.stringify(data)});
 const transport=async(url,opt={})=>{
  requests.push([url,opt.method]);const args=opt.body?JSON.parse(opt.body):{};
  if(url.includes('/token?grant_type=password')){
    loginCount++;if(loginCount===1)return resp({error_code:'invalid_credentials',msg:'Invalid login credentials'},400);
    const expires=Math.floor(Date.now()/1000)+3600;const token='x.'+Buffer.from(JSON.stringify({exp:expires})).toString('base64url')+'.x';
    return resp({access_token:token,refresh_token:'mock-refresh',expires_at:expires,user});
  }
  if(url.includes('/business_members'))return resp([{business_id:'biz',role:'owner',active:true}]);
  if(url.includes('/devices')){assert.equal(args.user_id,user.id);return resp(null,204);}
  if(url.includes('gk_print_mode_v0937')){enabled=args.p_enabled;return resp({enabled});}
  if(url.includes('gk_print_poll_v0947')){const j=jobs.find(x=>x.status!=='confirmed');let fresh=j?.status==='queued';if(j&&args.p_claim)j.status='printing';return resp({enabled,job:args.p_claim?j:null,fresh});}
  if(url.includes('gk_print_confirm_v0937')){let j=jobs.find(x=>x.id===args.p_job);if(!ackLost){ackLost=true;throw Error('network lost reply');}j.status='confirmed';acked.push(j.copy);return resp({confirmed:true,id:j.id});}
  if(url.includes('/logout?scope=local'))return resp(null,204);
  throw Error('Unexpected request '+url);
 };
 const native={ready:()=>true,result:id=>state.get(id)||'none',submit:(id,ticket,order,copy)=>{assert(!state.has(id));state.set(id,'accepted');submitted.push({id,ticket,order,copy});return 'accepted';},resetAfterReview(){throw Error('unexpected replay')}};
 const doc={getElementById:by,documentElement:el(),baseURI:'https://naturavidabo.github.io/GOOD-KIMG/',hidden:false,addEventListener(){},head:{appendChild(){}},createElement:el};
 const sandbox={document:doc,navigator:{userAgent:'Android 7.1.2 SUNMI V2',onLine:true},fetch:transport,crypto:require('node:crypto').webcrypto,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},sessionStorage:{},setTimeout(fn,ms){timers.set(++n,{fn,ms});return n},clearTimeout(i){timers.delete(i)},console,URL,URLSearchParams,atob,confirm:()=>true,addEventListener(){},GKReceiverNative:native};
 sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(bundle,sandbox);await flush();
 by('email').value=user.email;by('password').value='mock password';await by('login').onsubmit({preventDefault(){}});assert.match(by('status').textContent,/Correo o contraseña incorrectos/);
 await by('login').onsubmit({preventDefault(){}});assert.equal(by('controls').hidden,false);assert.equal(by('password').value,'');assert.equal(loginCount,2);assert(requests.some(x=>x[0].includes('/token?grant_type=password')));
 console.log('OK APK bundle: actual packaged auth transport, invalid credentials, successful login and device registration.');
 await by('toggle').onclick();await flush();
 const tick=async()=>{const e=[...timers].sort((x,y)=>x[1].ms-y[1].ms)[0];assert(e,'receiver timer');timers.delete(e[0]);await e[1].fn();await flush();};
 await tick();assert.equal(submitted.length,1);assert.equal(acked.length,0);
 await tick();assert.equal(submitted.length,1);assert.deepEqual(acked,['client']);
 await tick();await tick();await tick();
 assert.deepEqual(submitted.map(x=>x.order+' '+x.copy),['27 CLIENTE','27 COCINA','28 CLIENTE','28 COCINA']);
 assert.match(submitted[0].ticket,/Pollo/i);assert.doesNotMatch(submitted[2].ticket,/Pollo/i);assert.match(submitted[2].ticket,/Mini/i);assert.equal(new Set(submitted.map(x=>x.id)).size,4);
 await by('toggle').onclick();await by('signout').onclick();assert(requests.some(x=>x[0].includes('/logout?scope=local')));
 console.log('OK receiver: exact four ordered copies, lost acknowledgement does not duplicate, signout local only.');
 const java=fs.readFileSync('android-gk-receiver/app/src/main/java/bo/goodking/receiver/ReceiverActivity.java','utf8');
 assert(java.indexOf('putString(id,"attempted").commit()')<java.indexOf('p.printBitmap(bitmap,intermediate)'));assert(java.includes('p.lineWrap(3,callback)'));assert(java.includes('token!=attemptToken'));
})().catch(e=>{console.error(e);process.exitCode=1;});
(async()=>{
 const elements=new Map(),store=new Map(),sent=[];let finishSend,directCalls=0,queued=false;
 function ui(id){if(!elements.has(id))elements.set(id,{...el(),open:id==='printDialog'});return elements.get(id)}
 const sender={authContext:{businessId:'biz'},authSession:{},navigator:{onLine:true},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},$:ui,showPrint(){directCalls++;ui('printDialog').open=true},document:{addEventListener(){}},toast(){},getDeviceId:async()=> 'phone',registerRemoteDevice:async()=>{},setTimeout:()=>1,clearTimeout(){},supabaseClient:{rpc:async(name,args)=>{if(name.includes('status'))return {data:{receiver:{online:false,device_id:'sunmi'},jobs:queued?[{copy:'client',status:'queued'},{copy:'kitchen',status:'queued'}]:[]}};sent.push(args);return new Promise(resolve=>{finishSend=()=>{queued=true;resolve({data:{receiver:{online:false,device_id:'sunmi'},jobs:[{copy:'client',status:'queued'},{copy:'kitchen',status:'queued'}]}})}});}}};
 vm.createContext(sender);vm.runInContext(fs.readFileSync('v099-remote-print.js','utf8'),sender);sender.sale=a;
 vm.runInContext("showPrint({...sale,status:'confirmed'})",sender);assert.equal(directCalls,1);assert.equal(ui('gkRemoteSend').hidden,true);
 ui('printDialog').open=false;await vm.runInContext('toggleRemoteV0946()',sender);vm.runInContext("showPrint({...sale,status:'confirmed'})",sender);await flush();
 assert.equal(ui('gkRemoteSend').hidden,false);assert.match(ui('gkPrintStatus').textContent,/desconectada/);
 const one=vm.runInContext('sendRemoteV0946()',sender),two=vm.runInContext('sendRemoteV0946()',sender);await flush();assert.equal(sent.length,1);assert.equal(sent[0].p_sale,a.id);finishSend();await Promise.all([one,two]);
 assert.equal(ui('gkRemoteSend').hidden,true);assert.match(ui('gkPrintStatus').textContent,/en la nube/);assert.equal(ui('printDoneBtn').textContent,'Seguir vendiendo');
 console.log('OK sender: local mode untouched, offline registered receiver allowed, duplicate click blocked.');
})().catch(e=>{console.error(e);process.exitCode=1;});
