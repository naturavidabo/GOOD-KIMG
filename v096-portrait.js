/* Good King: portrait-only mobile workflow. Browser and OS decide whether lock is allowed. */
(function(){
  var ua=navigator.userAgent||'';
  var mobile=/Android|iPhone|iPod|iPad|SUNMI|GoodKingAndroid/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
  if(!mobile)return;
  var root=document.documentElement;
  var locking=false;
  function landscape(){
    var s=window.screen;
    // Actual display orientation, not viewport height: opening a keyboard must not block sales.
    if(s&&s.orientation&&typeof s.orientation.type==='string')return s.orientation.type.indexOf('landscape')===0;
    if(typeof window.orientation==='number')return Math.abs(window.orientation)===90;
    if(s&&s.width&&s.height)return s.width>s.height;
    return !!(window.matchMedia&&window.matchMedia('(orientation: landscape)').matches);
  }
  function sync(){
    var gate=document.getElementById('gkPortraitGate');
    if(!gate)return;
    var blocked=landscape();
    root.classList.toggle('gk-portrait-blocked',blocked);
    gate.hidden=!blocked;
    if(blocked&&document.activeElement&&typeof document.activeElement.blur==='function')document.activeElement.blur();
  }
  function lock(){
    var orientation=window.screen&&window.screen.orientation;
    if(locking||!orientation||typeof orientation.lock!=='function')return;
    // Ordinary browser tabs are often denied; the PWA manifest supplies the supported native lock.
    locking=true;
    try{
      Promise.resolve(orientation.lock('portrait-primary')).then(function(){locking=false;sync();},function(){locking=false;sync();});
    }catch(e){locking=false;sync();}
  }
  function update(){sync();lock();}
  document.addEventListener('DOMContentLoaded',update);
  window.addEventListener('orientationchange',update);
  window.addEventListener('resize',sync);
  window.addEventListener('pageshow',update);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)update();});
  document.addEventListener('fullscreenchange',update);
  var orientation=window.screen&&window.screen.orientation;
  if(orientation&&typeof orientation.addEventListener==='function')orientation.addEventListener('change',update);
  if(document.readyState!=='loading')update();
})();
