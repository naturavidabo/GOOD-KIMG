'use strict';
/* Receiver is only packaged in the native APK, never injected in the normal web app. */
(function(){
  var byId=function(id){return document.getElementById(id);}, native=window.GKReceiverNative;
  var config=window.GOOD_KING_CONFIG;
  var client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{storageKey:'gk-receiver-session',persistSession:true,autoRefreshToken:true}});
  function uuid(){var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;var h=Array.from(b).map(function(n){return n.toString(16).padStart(2,'0');}).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
  var business='',device='',instance=uuid(),enabled=false,running=false,blocked=null,manual=false,refreshTimer=null;
  function status(t){byId('status').textContent=t;}
  function render(){byId('login').hidden=!!business;byId('controls').hidden=!business;byId('toggle').textContent=enabled?'Desactivar receptor':'Activar receptor';byId('toggle').disabled=running;byId('recover').hidden=!blocked;byId('signout').disabled=enabled||running;}
  async function rpc(name,extra){var result=await client.rpc(name,Object.assign({p_business:business,p_device:device,p_instance:instance},extra||{}));if(result.error)throw result.error;return result.data;}
  async function authenticated(session){
    if(!session||!session.user)return;
    var u=session.user.id, query=await client.from('business_members').select('business_id,role,active').eq('user_id',u).eq('active',true).maybeSingle();
    if(query.error||!query.data)throw query.error||new Error('Cuenta sin negocio asignado.');
    var b=query.data.business_id, key='gk-receiver-device-'+b+'-'+u;
    var d=localStorage.getItem(key)||uuid();localStorage.setItem(key,d);
    var res=await client.from('devices').upsert({id:d,business_id:b,user_id:u,device_name:'SUNMI · GK Receptor',platform:'Android GK Receptor',app_version:'0.1.0',active:true,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:'id'});
    if(res.error)throw res.error;device=d;business=b;status('Conectado. Activa el receptor para recibir pedidos.');render();
  }
  function sleep(ms){return new Promise(function(resolve){setTimeout(resolve,ms);});}
  async function confirmJob(job){await rpc('gk_print_confirm_v0937',{p_job:job.id});blocked=null;status('Pedido '+job.snapshot.orderNumber+' · '+(job.copy==='client'?'cliente':'cocina')+' enviado a la impresora.');}
  async function processJob(data){
    var job=data.job;if(!job)return;
    if(!job.snapshot||job.snapshot.id!==job.sale_id||!['client','kitchen'].includes(job.copy)||!job.id)throw Error('Ticket sin identidad válida.');
    var state=native.result(job.id);
    if(state==='accepted'){await confirmJob(job);return;}
    if(state==='attempted'||state==='uncertain'||state==='invalid'){
      blocked=job;status('Pedido '+job.snapshot.orderNumber+' pendiente de comprobación. Revisa el papel antes de continuar.');return;
    }
    if(!data.fresh&&!manual){blocked=job;status('Pedido '+job.snapshot.orderNumber+' pendiente de revisión. No se enviará dos veces.');return;}
    manual=false;
    var ticket=window.GKPrinting.makeTicket(job.snapshot,job.copy,job.snapshot.customerName||'');
    var copy=job.copy==='client'?'CLIENTE':'COCINA';
    state=native.submit(job.id,ticket,String(job.snapshot.orderNumber),copy);
    if(state==='not-ready'){blocked=job;status('Impresora no disponible. Revisa la conexión.');return;}
    if(state==='attempted'){
      var deadline=Date.now()+17000;
      while(Date.now()<deadline&&native.result(job.id)==='attempted')await sleep(250);
      state=native.result(job.id);
    }
    if(state==='accepted'){await confirmJob(job);return;}
    blocked=job;status('No se confirmó el papel del pedido '+job.snapshot.orderNumber+'. Revisa antes de repetir.');
  }
  async function cycle(){
    if(!enabled||running)return;running=true;render();
    try{
      if(blocked){if(native.ready())await rpc('gk_print_poll_v0937',{p_claim:false});return;}
      if(!native.ready()){status('Esperando impresora interna.');return;}
      var data=await rpc('gk_print_poll_v0937',{p_claim:true});
      if(!data.enabled){enabled=false;status('Receptor desactivado.');return;}
      if(data.job){await processJob(data);}
      else status('Receptor activo · esperando pedidos.');
    }catch(e){status('Conexión interrumpida. Los pedidos quedan guardados.');}
    finally{running=false;render();if(enabled)refreshTimer=setTimeout(cycle,blocked?4000:1200);}
  }
  byId('login').onsubmit=async function(e){e.preventDefault();var button=byId('loginBtn');button.disabled=true;status('Verificando acceso…');try{var r=await client.auth.signInWithPassword({email:byId('email').value.trim(),password:byId('password').value});if(r.error)throw r.error;byId('password').value='';await authenticated(r.data.session);}catch(e){status('No se pudo iniciar sesión. Comprueba la conexión y tus datos.');}finally{button.disabled=false;}};
  byId('toggle').onclick=async function(){if(running||!business)return;running=true;render();try{
    if(enabled){clearTimeout(refreshTimer);await rpc('gk_print_mode_v0937',{p_enabled:false});enabled=false;blocked=null;status('Receptor desactivado.');}
    else{if(!native.ready())throw Error('La impresora interna todavía no está conectada.');await rpc('gk_print_mode_v0937',{p_enabled:true});enabled=true;status('Receptor activo.');}
  }catch(e){status(e.message||'No se pudo cambiar el modo.');}
  finally{running=false;render();if(enabled){clearTimeout(refreshTimer);cycle();}}};
  byId('recover').onclick=async function(){if(!blocked||running)return;var job=blocked,st=native.result(job.id);running=true;render();try{
    if(st==='accepted')await confirmJob(job);
    else if(st==='none'){if(window.confirm('¿Confirmas que este ticket pendiente no salió en papel?')){manual=true;blocked=null;}}
    else if(window.confirm('Mira el papel. ¿Salió COMPLETO este ticket? Aceptar marca solo esta copia como entregada.')){await confirmJob(job);}
    else if(window.confirm('¿Revisaste la salida y confirmas que NO salió este ticket? Solo entonces se intentará otra vez.')){if(!native.resetAfterReview(job.id))throw Error('La impresora sigue ocupada.');manual=true;blocked=null;}
  }catch(e){status('No se pudo resolver el pendiente.');}finally{running=false;render();if(enabled){clearTimeout(refreshTimer);cycle();}}};
  byId('signout').onclick=async function(){if(enabled||running)return;try{await client.auth.signOut();}finally{business='';device='';blocked=null;status('Inicia sesión con tu cuenta Good King.');render();}};
  if(!native){status('Abre esta pantalla desde GK Receptor en la SUNMI.');byId('login').hidden=true;return;}
  (async function(){try{var r=await client.auth.getSession();if(r.error)throw r.error;await authenticated(r.data.session);}catch(e){status('Inicia sesión con tu cuenta Good King.');render();}})();
})();
