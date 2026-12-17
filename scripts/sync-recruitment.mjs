// Only send the transient Sites credential to this project's fixed live origin.
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
const target = process.env.LIFE_RECRUITMENT_URL
if (!target || new URL(target).protocol !== 'https:' || new URL(target).pathname !== '/api/recruitment') {
  throw Error('Set LIFE_RECRUITMENT_URL to the trusted HTTPS endpoint of your own site')
}
const path=process.argv[2]
const body=path?JSON.stringify(JSON.parse(readFileSync(path,'utf8'))):undefined
const input=process.stdin
if(input.isTTY)input.setRawMode(true)
const lines=createInterface({input,terminal:false})
console.log('Ready for Sites service access on stdin (hidden).')
const [token]=await new Promise(resolve=>lines.once('line',value=>resolve([value.trim()])))
lines.close()
if(input.isTTY)input.setRawMode(false)
input.pause()
if(!token)throw Error('Missing service credential')
async function request(method='GET'){
  let res
  try {
    res=await fetch(target,{method,headers:{'OAI-Sites-Authorization':'Bearer '+token,'x-recruitment':'1','content-type':'application/json'},
      redirect:'error',signal:AbortSignal.timeout(25000),body:method==='POST'?body:undefined})
  } catch(e){throw Error('Site unavailable: '+(e.cause?.code||e.name))}
  if(!res.ok)throw Error('Recruitment '+method+' HTTP '+res.status)
  return res.json()
}
if(body)console.log(await request('POST'))
const data=await request()
if(body){
  if(data.summary!==JSON.parse(body).summary)throw Error('Summary verification failed')
  const {keyOf}=await import('../app/recruitment.mjs')
  const keys=new Set(data.jobs.map(keyOf))
  if(JSON.parse(body).jobs.some(job=>!keys.has(keyOf(job))))throw Error('Missing job after write')
  console.log(JSON.stringify({updated:data.updated,active:data.jobs.length,verified:true}))
}else console.log(JSON.stringify(data))
