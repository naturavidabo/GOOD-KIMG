const fs=require('node:fs');
const esbuild=require('esbuild');
const files=['compat.js','vendor/supabase-lite.js','app.js','v06.js','v07.js','v08.js','v09.js','v092.js','v093.js','v094.js','v095-online.js','v096-portrait.js','v097-cash-recovery.js','v098-reset.js','v099-remote-print.js'];
const source="'use strict';\n"+files.map(p=>'\n;\n'+fs.readFileSync(p,'utf8')).join('');
const out=esbuild.transformSync(source,{target:'chrome55',minifyWhitespace:true,minifySyntax:true,legalComments:'inline',charset:'utf8'});
const version=JSON.parse(fs.readFileSync('version.json','utf8')).version;
fs.writeFileSync('good-king.compat.js','/* Good King build '+version+' | Generated: npm run build:compat */\n'+out.code);
// A network-only alternate entrance for devices with a damaged offline shell.
fs.copyFileSync('index.html','acceso.html');

