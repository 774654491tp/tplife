import {build} from 'esbuild'
import {copyFile, mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const out = new URL('../src/main/resources/static/', import.meta.url)
await mkdir(out, {recursive:true})
await build({
  absWorkingDir:fileURLToPath(new URL('.', import.meta.url)),
  entryPoints:['src/main.jsx'],
  outfile:fileURLToPath(new URL('life.js', out)),
  tsconfigRaw:{compilerOptions:{alwaysStrict:true}},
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
for (const file of ['favicon.svg', 'ridge.svg']) {
  await copyFile(new URL('public/' + file, import.meta.url), new URL(file, out))
}
