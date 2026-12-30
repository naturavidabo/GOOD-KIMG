const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('v096-portrait.js','utf8');
function setup(ua,type,windowOrientation){
 const callbacks={},screen={width:360,height:640},gate={hidden:true};
 let blocked=false,lastLock='',blurs=0;
 if(type)screen.orientation={type,lock(value){lastLock=value;return Promise.reject(new Error('not allowed in browser tab'));},addEventListener(name,fn){callbacks['screen:'+name]=fn}};
 const window={screen,orientation:windowOrientation,addEventListener(name,fn){callbacks[name]=fn}};
 const document={readyState:'complete',getElementById:()=>gate,documentElement:{classList:{toggle(name,value){assert.equal(name,'gk-portrait-blocked');blocked=value}}},addEventListener(name,fn){callbacks[name]=fn},activeElement:{blur(){blurs++}}};
 vm.runInNewContext(source,{window,document,navigator:{userAgent:ua},Promise});
 return {gate,callbacks,screen,window,get blocked(){return blocked},get lastLock(){return lastLock},get blurs(){return blurs}};
}
(async()=>{
 const p=setup('Android SUNMI','portrait-primary');
 assert.equal(p.lastLock,'portrait-primary');assert.equal(p.gate.hidden,true);
 p.callbacks.resize();assert.equal(p.gate.hidden,true);
 p.screen.orientation.type='landscape-primary';p.callbacks['screen:change']();assert.equal(p.gate.hidden,false);assert.equal(p.blocked,true);assert(p.blurs>0);
 p.screen.orientation.type='portrait-primary';p.callbacks['screen:change']();assert.equal(p.gate.hidden,true);assert.equal(p.blocked,false);
 const fallback=setup('Android SUNMI',null,90);assert.equal(fallback.gate.hidden,false);
 fallback.window.orientation=0;fallback.callbacks.orientationchange();assert.equal(fallback.gate.hidden,true);
 const desktop=setup('Windows Chrome','landscape-primary');assert.equal(desktop.gate.hidden,true);assert.equal(desktop.lastLock,'');
 assert.equal(JSON.parse(fs.readFileSync('manifest.webmanifest')).orientation,'portrait-primary');
 for(const name of ['index.html','acceso.html']){const html=fs.readFileSync(name,'utf8');assert(html.includes('maximum-scale=1, user-scalable=no'));assert(html.includes('id="gkPortraitGate"'));}
 await Promise.resolve();
 console.log('OK: portrait lock, unsupported-browser fallback, keyboard resize, desktop unaffected and fixed mobile scale.');
})().catch(e=>{console.error(e);process.exitCode=1});
