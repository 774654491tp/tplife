import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../../chatgpt-auth'
export const dynamic='force-dynamic'
function reply(obj:unknown,status=200){return Response.json(obj,{status,headers:{'cache-control':'no-store'}})}
async function owner(){return (await getChatGPTUser())?.userId || null}
export async function GET(){
 const id=await owner();if(!id)return reply({},401)
 const row=await env.DB!.prepare('SELECT revision,payload FROM plans WHERE owner=?').bind(id).first<{revision:number,payload:string}>()
 return reply(row?{rev:row.revision,data:JSON.parse(row.payload)}:{rev:0})
}
export async function POST(req:Request){
 const id=await owner();if(!id)return reply({},401)
 if(req.headers.get('x-plan')!=='1')return reply({},403)
 const {rev,data}=await req.json() as any
 const body=JSON.stringify(data)
 if(!Number.isSafeInteger(rev)||rev<0||!data?.prefs||!['tasks','logs','jobs','removed'].every(k=>Array.isArray(data[k])))return reply({},400)
 if(new TextEncoder().encode(body).length>1600000)return reply({},413)
 const result=await (rev===0?env.DB!.prepare('INSERT OR IGNORE INTO plans(owner,revision,payload) VALUES(?,1,?)').bind(id,body):env.DB!.prepare('UPDATE plans SET revision=revision+1,payload=? WHERE owner=? AND revision=?').bind(body,id,rev)).run()
 return result.meta.changes?reply({rev:rev+1}):reply({},409)
}

