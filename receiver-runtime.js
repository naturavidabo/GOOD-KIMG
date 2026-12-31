/* Standalone GK Receptor: auth/REST transport for old Android WebView.
   Keep this out of the normal Good King bundle. */
if (!String.prototype.padEnd) String.prototype.padEnd=function(n,fill){var v=String(this),p=fill===undefined?' ':String(fill);return v.length<n&&p?v+p.repeat(Math.ceil((n-v.length)/p.length)).slice(0,n-v.length):v;};
var gkReceiverRawFetch=window.fetch.bind(window);
function fetchWithTimeout(url,options,ms){
  options=options||{};ms=ms||12000;
  var timer,ctrl=typeof AbortController==='function'?new AbortController():null;
  var opt=Object.assign({},options,{cache:options.cache||'no-store'});
  if(ctrl)opt.signal=ctrl.signal;
  return new Promise(function(resolve,reject){
    timer=setTimeout(function(){if(ctrl)ctrl.abort();var e=new Error('Tiempo de conexión agotado');e.code='receiver_timeout';reject(e);},ms);
    gkReceiverRawFetch(url,opt).then(function(r){clearTimeout(timer);resolve(r);},function(e){clearTimeout(timer);reject(e);});
  });
}
// REST calls in the bundled local client use fetch directly; give them the same bound.
window.fetch=function(url,options){return fetchWithTimeout(url,options);};
