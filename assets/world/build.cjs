const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(process.argv[2]||'.','node_modules')
const esbuild=require(path.join(root,'esbuild'))
const read=file=>fs.readFileSync(file,'utf8')
const write=(file,text)=>fs.writeFileSync('dist/'+file,text)
fs.mkdirSync('dist',{recursive:true})
const pack=options=>esbuild.buildSync({nodePaths:[root],bundle:true,minify:true,write:false,format:'iife',...options}).outputFiles[0].text
const license='/*! Three.js\n'+read(path.join(root,'three/LICENSE'))+'\n*/\n'
write('world.js',license+pack({entryPoints:['src/core.js'],globalName:'WorldCore'}))
write('world.mjs',license+pack({entryPoints:['src/core.js'],format:'esm'}))
write('route.mjs',pack({entryPoints:['walk/route.js'],format:'esm'}))
function host(name,template,code){
  write(name+'.html',read(template).replace('/*BUNDLE*/',()=> '/*CORE*/\n;window.houseDraft=/*DRAFT*/;'+code.replace(/<\/script/gi,'<\\/script')))
}
for(const dir of ['walk','example']){
  const contents=read(dir+'/host.js').replace('import { createWorld } from "../src/core.js";','const {createWorld}=WorldCore;')
  host(dir,dir+(dir==='walk'?'/index.html':'/template.html'),pack({stdin:{contents,resolveDir:path.resolve(dir)}}))
}
if(process.argv[3]){
  const html=read('dist/walk.html').replace('/*DRAFT*/','{}').replace('/*CORE*/',()=>read('dist/world.js').replace(/<\/script/gi,'<\\/script'))
  fs.writeFileSync(process.argv[3],html)
}
write('project.mjs',pack({entryPoints:['project/model.js'],format:'esm'}))
require('./embed.cjs')
