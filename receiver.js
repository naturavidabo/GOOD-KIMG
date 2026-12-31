'use strict';
/* Independent foreground receiver. Nothing in this file runs in Good King's sales flow. */
(function(){
  var by=function(id){return document.getElementById(id);}, native=window.GKReceiverNative, config=window.GOOD_KING_CONFIG;
  if(!native){by('status').textContent='Abre GK Receptor en la SUNMI.';by('login').hidden=true;return;}
  var client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{storageKey:'gk-receiver-session',persistSession:true,autoRefreshToken:true}});
  function uuid(){var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;var h=Array.from(b).map(function(n){return ('0'+n.toString(16)).slice(-2);}).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
  function storage(key,value){try{if(value!==undefined)localStorage.setItem(key,value);return localStorage.getItem(key);}catch(e){return null;}}
  var business='',device='',instance='',enabled=false,running=false,blocked=null,reviewId='',refreshTimer=null,loginBusy=false,reconnect=false,failures=0,account='',last='',online=false,restoring=false;
  function status(t){by('status').textContent=t;}
  function render(){
    by('login').hidden=!!business;by('controls').hidden=!business;by('toggle').textContent=enabled?'Desactivar receptor':'Activar receptor';
    by('toggle').disabled=running||!!blocked;by('review').hidden=!blocked;by('printed').disabled=running;by('retry').disabled=running;
    by('signout').disabled=enabled||running||!!blocked;by('loginBtn').disabled=loginBusy||restoring;
    by('receiverAccount').textContent=account;by('indicator').textContent=enabled?(online?'Receptor activo':'Reconectando'):'Receptor desactivado';
    by('indicator').className=enabled&&online?'active':'inactive';by('last').textContent=last;
    by('job').textContent=blocked?'Pedido '+blocked.snapshot.orderNumber+' · '+(blocked.copy==='client'?'CLIENTE':'COCINA'):'';
    by('showPassword').textContent=by('password').type==='password'?'Ver':'Ocultar';
  }
  function errText(e,stage){
    var code=String(e&& (e.code||e.error_code)||''),msg=String(e&&e.message||''),http=Number(e&&e.status||0);
    if(code==='invalid_credentials'||/invalid login credentials/i.test(msg))return 'Correo o contraseña incorrectos. Usa el mismo correo exacto de Good King.';
    if(code==='email_not_confirmed')return 'Confirma el correo en Good King antes de ingresar.';
    if(http===429||code==='over_request_rate_limit')return 'Demasiados intentos. Espera un momento.';
    if(http===401||code==='session_not_found'||code==='refresh_token_not_found')return 'La sesión expiró. Vuelve a ingresar en este receptor.';
    if(code==='receiver_timeout'||!navigator.onLine||/failed to fetch|network|load failed|timeout/i.test(msg))return 'No hay respuesta de internet. Comprueba la conexión y vuelve a intentar.';
    if(stage==='membership')return 'La cuenta inició sesión, pero no se pudo comprobar el negocio. Verifica que esté activa en Good King.';
    if(stage==='device')return 'La cuenta es válida, pero no se pudo registrar esta SUNMI. Pulsa ingresar de nuevo.';
    if(stage==='auth')return 'No se pudo verificar el acceso. Comprueba el correo, la contraseña y la conexión.';
    return msg&&msg.length<=130?msg:'No se pudo comunicar con Good King.';
  }
  async function rpc(name,extra){var result=await client.rpc(name,Object.assign({p_business:business,p_device:device,p_instance:instance},extra||{}));if(result.error)throw result.error;return result.data;}
  async function authenticated(session){
    if(!session||!session.user)throw new Error('Sesión sin usuario.');
    var u=session.user.id,query=await client.from('business_members').select('business_id,role,active').eq('user_id',u).eq('active',true).maybeSingle();
    if(query.error||!query.data){var e=query.error||new Error('Cuenta sin negocio asignado.');e.stage='membership';throw e;}
    var b=query.data.business_id,key='gk-receiver-device-'+b+'-'+u;
    var d=storage(key)||uuid(),i=storage(key+'-instance')||uuid();storage(key,d);storage(key+'-instance',i);
    var res=await client.from('devices').upsert({id:d,business_id:b,user_id:u,device_name:'SUNMI · GK Receptor',platform:'Android GK Receptor',app_version:'0.1.1',active:true,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:'id'});
    if(res.error){res.error.stage='device';throw res.error;}
    device=d;instance=i;business=b;account=session.user.email||'';enabled=false;online=false;blocked=null;reviewId='';failures=0;
    reconnect=storage(key+'-enabled')==='on';status('Conectado. Activa el receptor para recibir pedidos.');render();
    if(reconnect)await activate();
  }
  function pref(on){storage('gk-receiver-device-'+business+'-'+(client.auth._readStored()?.user?.id||'')+'-enabled',on?'on':'off');}
  function sleep(ms){return new Promise(function(resolve){setTimeout(resolve,ms);});}
  function schedule(ms){clearTimeout(refreshTimer);if(enabled||reconnect)refreshTimer=setTimeout(cycle,ms);}
  async function confirmJob(job){
    // A successful durable local receipt permits retrying only the cloud acknowledgement.
    var ack=await rpc('gk_print_confirm_v0937',{p_job:job.id});
    if(!ack||!ack.confirmed||ack.id!==job.id)throw Error('Supabase no confirmó este ticket.');
    blocked=null;reviewId='';last='Último envío: pedido '+job.snapshot.orderNumber+' · '+(job.copy==='client'?'cliente':'cocina');
    status(last);render();
  }
  function block(job,message){blocked=job;status(message);render();}
  async function processJob(data){
    var job=data.job;if(!job)return;
    if(!job.snapshot||job.snapshot.id!==job.sale_id||!['client','kitchen'].includes(job.copy)||!job.id||!Number.isInteger(Number(job.snapshot.orderNumber))||Number(job.snapshot.orderNumber)<1)throw Error('Ticket sin identidad válida.');
    var state=native.result(job.id);
    if(state==='accepted'){await confirmJob(job);return;}
    if(state==='attempted'||state==='uncertain'||state==='invalid'){block(job,'Envío anterior sin confirmación. Revisa solo este ticket antes de continuar.');return;}
    if(!data.fresh&&reviewId!==job.id){block(job,'Este ticket se asignó antes. Comprueba el papel; no se repetirá solo.');return;}
    reviewId='';
    var ticket=window.GKPrinting.makeTicket(job.snapshot,job.copy,'');
    var copy=job.copy==='client'?'CLIENTE':'COCINA';
    status('Enviando pedido '+job.snapshot.orderNumber+' · '+copy.toLowerCase()+'…');
    state=native.submit(job.id,ticket,String(job.snapshot.orderNumber),copy);
    if(state==='not-ready'){block(job,'La impresora no está disponible. Conéctala y revisa este ticket.');return;}
    if(state==='attempted'){
      var deadline=Date.now()+21000;
      while(Date.now()<deadline&&native.result(job.id)==='attempted')await sleep(250);
      state=native.result(job.id);
    }
    if(state==='accepted'){await confirmJob(job);return;}
    block(job,'No se confirmó el envío de este ticket. Revisa el papel antes de repetirlo.');
  }
  async function activate(){
    if(running||!business)return;running=true;render();
    try{
      if(!native.ready()){status('Esperando la impresora interna.');reconnect=true;return;}
      var mode=await rpc('gk_print_mode_v0937',{p_enabled:true});if(!mode?.enabled)throw Error('Supabase no confirmó el receptor.');
      enabled=true;reconnect=false;online=true;failures=0;pref(true);status('Receptor activo · esperando pedidos.');
    }catch(e){online=false;status(errText(e,'mode'));if(reconnect)failures++;}
    finally{running=false;render();schedule(enabled?0:Math.min(15000,2000*Math.max(1,failures)));}
  }
  async function cycle(){
    if(running||!business||document.hidden)return;
    if(!enabled&&reconnect){await activate();return;}
    if(!enabled)return;
    running=true;render();
    try{
      if(!native.ready()){online=false;status('Esperando impresora interna.');return;}
      if(blocked){
        var beat=await rpc('gk_print_poll_v0947',{p_claim:false});online=!!beat?.enabled;
        if(!online){enabled=false;reconnect=true;return;}
        // Only acknowledgement can retry automatically; no print retry after uncertainty.
        if(native.result(blocked.id)==='accepted')await confirmJob(blocked);
        return;
      }
      var data=await rpc('gk_print_poll_v0947',{p_claim:true});
      if(!data?.enabled){enabled=false;online=false;reconnect=true;status('Restableciendo receptor…');return;}
      online=true;failures=0;
      if(data.job)await processJob(data);else status('Receptor activo · esperando pedidos.');
    }catch(e){
      online=false;failures++;
      if([401,403].includes(Number(e.status))||['session_not_found','refresh_token_not_found','session_expired'].includes(String(e.code||''))){
        enabled=false;reconnect=false;business='';account='';status(errText(e,'auth'));
      }else status('Conexión interrumpida. Los pedidos quedan guardados; reconectando…');
    }finally{running=false;render();schedule(failures?Math.min(15000,1500*Math.pow(2,Math.min(failures,4))):blocked?3000:1100);}
  }
  by('login').onsubmit=async function(e){
    e.preventDefault();if(loginBusy||restoring)return;loginBusy=true;render();status('Verificando acceso…');
    try{var r=await client.auth.signInWithPassword({email:by('email').value.trim().toLowerCase(),password:by('password').value});if(r.error)throw r.error;by('password').value='';await authenticated(r.data.session);}
    catch(e){status(errText(e,e.stage||'auth'));}
    finally{loginBusy=false;render();}
  };
  by('showPassword').onclick=function(){by('password').type=by('password').type==='password'?'text':'password';render();};
  by('toggle').onclick=async function(){
    if(running||!business||blocked)return;
    if(!enabled){reconnect=true;await activate();return;}
    running=true;render();clearTimeout(refreshTimer);
    try{await rpc('gk_print_mode_v0937',{p_enabled:false});enabled=false;reconnect=false;online=false;pref(false);status('Receptor desactivado.');}
    catch(e){status(errText(e,'mode'));}
    finally{running=false;render();schedule(1200);}
  };
  by('printed').onclick=async function(){
    if(!blocked||running)return;
    if(!window.confirm('¿El papel muestra exactamente este pedido y esta copia?'))return;
    running=true;render();try{await confirmJob(blocked);}catch(e){status('No se confirmó en la nube. No reimprimas; inténtalo nuevamente.');}finally{running=false;render();schedule(1000);}
  };
  by('retry').onclick=async function(){
    if(!blocked||running)return;var job=blocked,st=native.result(job.id);
    if(st==='accepted'){status('Ya se envió este ticket. Espera la confirmación de la nube.');schedule(0);return;}
    if(!window.confirm('¿Comprobaste que NO salió este ticket?'))return;
    if(st!=='none'&&!native.resetAfterReview(job.id)){status('La impresora sigue ocupada o este intento no puede reiniciarse.');return;}
    reviewId=job.id;blocked=null;status('Preparando únicamente este ticket.');render();schedule(0);
  };
  by('signout').onclick=async function(){
    if(enabled||running||blocked)return;reconnect=false;clearTimeout(refreshTimer);
    try{var sess=await client.auth.getSession();if(sess.data?.session?.access_token)await client.auth._authFetch('/logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+sess.data.session.access_token}});}
    catch(e){}finally{client.auth._writeStored(null);business='';device='';instance='';account='';last='';status('Inicia sesión con tu cuenta Good King.');render();}
  };
  document.addEventListener('visibilitychange',function(){if(!document.hidden)schedule(0);});
  window.addEventListener('online',function(){schedule(0);});
  restoring=true;render();(async function(){
    try{var r=await client.auth.getSession();if(r.error)throw r.error;if(r.data.session)await authenticated(r.data.session);}
    catch(e){status(errText(e,e.stage||'auth'));}
    finally{restoring=false;render();}
  })();
})();
