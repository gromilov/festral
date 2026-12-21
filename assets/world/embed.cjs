// Bundle the same public mount() entry for the plugin and the local test fixture.
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(process.argv[2]||'.','node_modules')
const esbuild=require(path.join(root,'esbuild'))
const client=path.join(__dirname,'../../client.js')
const source=fs.readFileSync(client,'utf8')
const pattern=/\/\* PROJECT_WORLD_BEGIN \*\/[\s\S]*?\/\* PROJECT_WORLD_END \*\//g
if((source.match(pattern)||[]).length!==1)throw Error('Expected one project world module')
const code=esbuild.buildSync({
  entryPoints:['project/main.js'],bundle:true,minify:true,write:false,nodePaths:[root],
  loader:{'.html':'text','.css':'text'},format:'iife',globalName:'ProjectWorld',
  supported:{'template-literal':false},legalComments:'inline',banner:{js:'/*! Three.js\n'+fs.readFileSync(path.join(root,'three/LICENSE'),'utf8')+'*/'}
}).outputFiles[0].text
const updated=source.replace(pattern,()=> '/* PROJECT_WORLD_BEGIN */\n'+code+'\n    /* PROJECT_WORLD_END */')
if(updated!==source)fs.writeFileSync(client,updated)


