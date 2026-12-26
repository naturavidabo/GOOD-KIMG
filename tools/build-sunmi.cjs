// Good King: compilación independiente de prueba para SUNMI / Chrome 62.
// Ejecutar desde la raíz del repositorio: node tools/build-sunmi.cjs
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const acorn = require('acorn');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist-sunmi');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const entry of fs.readdirSync(root, {withFileTypes:true})) {
  if (entry.name === 'assets' || entry.name === 'vendor' || (entry.isFile() && /\.(html|css|js|json|webmanifest)$/.test(entry.name) && !/^package/.test(entry.name))) {
    fs.cpSync(path.join(root,entry.name),path.join(out,entry.name),{recursive:true});
  }
}
const index = path.join(out,'index.html');
let html = fs.readFileSync(index,'utf8');
const scripts = [...html.matchAll(/<script\s+src="([^"?]+)(?:\?[^"]*)?"\s*><\/script>/g)].map(m=>m[1]);
if (!scripts.includes('app.js') || !scripts.includes('vendor/supabase-lite.js')) throw Error('No se encontró el arranque esperado');
const poly = path.join(out,'sunmi-compat');
fs.mkdirSync(poly,{recursive:true});
for (const [pkg,file] of [
  ['core-js-bundle/minified.js','core-js.js'],
  ['abortcontroller-polyfill/dist/polyfill-patch-fetch.min.js','abort.js'],
  ['dialog-polyfill/dist/dialog-polyfill.js','dialog.js'],
  ['dialog-polyfill/dist/dialog-polyfill.css','dialog.css']
]) fs.copyFileSync(require.resolve(pkg),path.join(poly,file));
fs.writeFileSync(path.join(poly,'init.js'),"document.querySelectorAll('dialog').forEach(function(d){if(typeof d.showModal !== 'function') window.dialogPolyfill.registerDialog(d);});");
fs.writeFileSync(path.join(poly,'screen.css'),`
@media(max-width:480px){
  .topbar button,.category-tabs button,.segmented button,.primary-action,.secondary-action {min-height:44px}
  .product-grid {grid-template-columns:repeat(2,minmax(0,1fr))}
  .floating-cart {max-width:calc(100% - 24px);left:12px;right:12px;width:auto}
  .hero-row h1 {font-size:20px;line-height:1.2}
  .auth-card {max-width:100%;box-sizing:border-box}
  * {scroll-behavior:auto!important}
}
`);
html=html.replace('</head>','<link rel="stylesheet" href="sunmi-compat/dialog.css"><link rel="stylesheet" href="sunmi-compat/screen.css"></head>');
html=html.replace(/<script\s+src="config\.js[^"]*"\s*><\/script>/,'<script src="sunmi-compat/core-js.js"></script><script src="sunmi-compat/abort.js"></script><script src="sunmi-compat/dialog.js"></script><script src="sunmi-compat/init.js"></script>$&');
html=html.replace(/<link\s+rel="manifest"[^>]*>/,'');
html=html.replace(/<title>[^<]*<\/title>/,'<title>Good King · SUNMI prueba</title>');
fs.writeFileSync(index,html);
for(const relative of scripts){
  const file=path.join(out,relative);
  let source=fs.readFileSync(file,'utf8');
  if(relative==='app.js'){
    // No instalar/cachear el service worker de producción en esta compilación experimental.
    source=source.replace('await registerServiceWorker();','/* SUNMI prueba: sin service worker */');
  }
  const result=babel.transformSync(source,{filename:file,sourceType:'script',babelrc:false,configFile:false,presets:[[require('@babel/preset-env'),{targets:{chrome:'62'},modules:false,bugfixes:true}]],comments:true});
  acorn.parse(result.code,{ecmaVersion:2018,sourceType:'script'});
  fs.writeFileSync(file,result.code+'\n');
  console.log('Chrome 62: '+relative);
}
console.log('Compilación separada: '+out+' ('+scripts.length+' scripts verificados sintácticamente)');
