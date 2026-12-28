import fs from 'node:fs'
import {build} from 'esbuild'
const files={}
for (const file of fs.readdirSync('assets')) {
 if(/\.(jpg|webp)$/.test(file)) files[file.split('.')[0]]='data:image/'+(file.endsWith('webp')?'webp':'jpeg')+';base64,'+fs.readFileSync('assets/'+file,'base64')
}
fs.mkdirSync('vendor',{recursive:true})
fs.writeFileSync('vendor/materials.js','window.textures='+JSON.stringify(files))
await build({entryPoints:['src/main.js'],bundle:true,outfile:'vendor/game.js',format:'iife',minify:true,target:'es2022'})