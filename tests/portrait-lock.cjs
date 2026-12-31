const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('v096-portrait.js','utf8');
function setup(ua,type,windowOrientation){
 const callbacks={},screen={width:360,height:640};
 let fallback=false,lastLock='',fullscreen=0;
 const button={hidden:true},grid={addEventListener(n,f){callbacks['grid:'+n]=f}};
 if(type)screen.orientation={type,lock(value){lastLock=value;return document.fullscreenElement?Promise.resolve():Promise.reject(new Error('not allowed in browser tab'));},addEventListener(name,fn){callbacks['screen:'+name]=fn}};
 const window={screen,orientation:windowOrientation,addEventListener(name,fn){callbacks[name]=fn}};
 const document={readyState:'complete',getElementById:id=>id==='gkPortraitLockBtn'?button:grid,documentElement:{classList:{toggle(name,value){assert.equal(name,'gk-portrait-fallback');fallback=value}},requestFullscreen(){fullscreen++;document.fullscreenElement=this;return Promise.resolve();}},addEventListener(name,fn){callbacks[name]=fn}};
 vm.runInNewContext(source,{window,document,navigator:{userAgent:ua},Promise});
 return {button,callbacks,screen,window,get fallback(){return fallback},get lastLock(){return lastLock},get fullscreen(){return fullscreen}};
}
(async()=>{
 const p=setup('Android SUNMI','portrait-primary');
 assert.equal(p.lastLock,'portrait-primary');assert.equal(p.fallback,false);assert.equal(p.button.hidden,false);
 await Promise.resolve();await Promise.resolve();
 p.screen.orientation.type='landscape-primary';p.callbacks['screen:change']();assert(p.fallback);
 p.screen.orientation.type='portrait-primary';p.callbacks['screen:change']();assert(!p.fallback);
 p.callbacks['grid:click']({isTrusted:true,target:{closest:()=>true}});assert.equal(p.fullscreen,1);
 const f=setup('Android SUNMI',null,90);assert(f.fallback);f.window.orientation=0;f.callbacks.orientationchange();assert(!f.fallback);
 const desktop=setup('Windows Chrome','landscape-primary');assert(!desktop.fallback);assert.equal(desktop.lastLock,'');assert(desktop.button.hidden);
 assert.equal(JSON.parse(fs.readFileSync('manifest.webmanifest')).orientation,'portrait-primary');
 assert.equal((fs.readFileSync('android-pos/app/src/main/AndroidManifest.xml','utf8').match(/android:screenOrientation="portrait"/g)||[]).length,2);assert.match(fs.readFileSync('android-gk-tickets/app/src/main/AndroidManifest.xml','utf8'),/screenOrientation="portrait"/);
 for(const name of ['index.html','acceso.html']){const html=fs.readFileSync(name,'utf8');assert(html.includes('maximum-scale=1, user-scalable=no'));assert(!html.includes('id="gkPortraitGate"'));assert(html.includes('id="gkPortraitLockBtn"'));}
 console.log('OK: portrait manifest, fullscreen gesture, unsupported OS fallback without blocking, desktop unaffected.');
})().catch(e=>{console.error(e);process.exitCode=1});
