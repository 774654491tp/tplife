import {build} from 'esbuild'
import {copyFile, mkdir} from 'node:fs/promises'

const out = 'src/main/resources/static'
await mkdir(out, {recursive:true})
await build({
  entryPoints:['local-ui/main.jsx'],
  outfile:out+'/life.js',
  jsx:'automatic',
  bundle:true,
  minify:true,
  charset:'utf8',
  legalComments:'eof',
  target:'es2020',
  external:['/ridge.svg'],
  define:{'process.env.NODE_ENV':'"production"'},
  logLevel:'info'
})
for(const file of ['favicon.svg','ridge.svg']) await copyFile('public/'+file,out+'/'+file)
