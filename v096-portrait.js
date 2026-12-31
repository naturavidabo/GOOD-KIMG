/* Lock portrait in installed mode or fullscreen; never block sales if the OS denies it. */
(function(){
  var ua=navigator.userAgent||'';
  var mobile=/Android|iPhone|iPod|iPad|SUNMI|GoodKingAndroid/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
  if(!mobile||/GoodKingAndroid\/0\.9\.35/i.test(ua))return; // The native Activity enforces portrait.
  var root=document.documentElement,locking=null,attempted=false;
  function landscape(){
    var s=window.screen;
    if(s&&s.orientation&&typeof s.orientation.type==='string')return s.orientation.type.indexOf('landscape')===0;
    if(typeof window.orientation==='number')return Math.abs(window.orientation)===90;
    return !!(s&&s.width>s.height);
  }
  function sync(){root.classList.toggle('gk-portrait-fallback',landscape());}
  function lock(){
    var orientation=window.screen&&window.screen.orientation;
    if(locking)return locking;
    if(!orientation||typeof orientation.lock!=='function')return Promise.resolve(false);
    try{locking=Promise.resolve(orientation.lock('portrait-primary')).then(function(){locking=null;sync();return true;},function(){locking=null;sync();return false;});return locking;}
    catch(e){locking=null;sync();return Promise.resolve(false);}
  }
  function fullscreenLock(){
    var enter=root.requestFullscreen||root.webkitRequestFullscreen;
    if(document.fullscreenElement||document.webkitFullscreenElement||!enter)return lock();
    try{return Promise.resolve(enter.call(root)).then(lock,function(){return lock();});}
    catch(e){return lock();}
  }
  function update(){sync();lock();}
  function setup(){
    update();
    var button=document.getElementById('gkPortraitLockBtn');
    if(button){button.hidden=false;button.onclick=function(){fullscreenLock().then(function(ok){if(!ok&&typeof toast==='function')toast('El sistema no permitió fijar la orientación. Desactiva la rotación automática de Android.',4500);});};}
    // The SUNMI is normally used from Chrome. A genuine first catalog touch grants fullscreen permission.
    var grid=document.getElementById('productGrid');
    if(grid&&/SUNMI|V2[_ -]?PRO|T5921/i.test(ua))grid.addEventListener('click',function(event){
      if(attempted||!event.isTrusted||!event.target.closest('button[data-delta="1"],button[data-add-product]'))return;
      attempted=true;
      if(!document.fullscreenElement&&!document.webkitFullscreenElement)fullscreenLock();
    },true);
  }
  document.addEventListener('DOMContentLoaded',setup);
  window.addEventListener('orientationchange',update);
  window.addEventListener('resize',sync);
  window.addEventListener('pageshow',update);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)update();});
  document.addEventListener('fullscreenchange',update);
  var orientation=window.screen&&window.screen.orientation;
  if(orientation&&typeof orientation.addEventListener==='function')orientation.addEventListener('change',update);
  if(document.readyState!=='loading')setup();
})();
