import {env} from 'cloudflare:workers'
import {z} from 'zod'
import {choices,keyOf,current,beijing} from '../../recruitment.mjs'

export const dynamic='force-dynamic'
const answer=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
const short=z.string().trim().min(1).max(150)
const date=z.string().date()
const optionalDate=date.or(z.literal('')).default('')
const job=z.object({
  unit:short, title:short, city:short, year:z.string().regex(/^20\d\d$/),
  code:z.string().trim().max(80).default(''),
  url:z.string().url().max(1500).regex(/^https?:\/\//i),
  note:z.string().trim().min(5).max(600),
  count:z.number().int().positive().max(100000).optional(),
  start:optionalDate,end:optionalDate,
  until:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  from:optionalDate,to:optionalDate,
  under:z.number().int().min(18).max(80).optional(),
  age:z.enum(['按出生区间判断','符合','不符合']).default('按出生区间判断'),
  kind:z.enum(choices.kind),
  ...Object.fromEntries(Object.entries(choices).filter(([k])=>k!=='kind')
    .map(([k,values])=>[k,z.enum(values).default('待核实')]))
}).refine(j=>(!j.until||j.end)&&(!j.end||j.start<=j.end)&&(!j.to||j.from<=j.to),'核对日期顺序及截止时刻')
const update=z.object({
  summary:z.string().trim().min(4).max(600),
  jobs:z.array(job).max(80),
  closed:z.array(z.string().max(800)).max(80).default([])
})
const contract={
  method:'POST /api/recruitment，JSON，附 x-recruitment: 1。每批最多80岗，按类别、年度、单位和代码（无代码用岗位和地点）自动合并，未提交的有效岗位保留。撤销时传原记录 key。',
  body:{summary:'实际检查的地区、来源和缺漏，不写个人信息',jobs:['见 fields'],closed:[]},
  fields:{unit:'单位',title:'岗位',city:'省市',year:'四位年字符串',url:'官方公告网址',note:'要求、依据及待核实事项',code:'可选岗位代码',count:'可选招聘人数，正整数',start:'报名日 YYYY-MM-DD',end:'截止日 YYYY-MM-DD，长期招聘可省略，7天内复核',until:'可选北京时间 HH:mm',from:'允许出生首日（含）',to:'允许出生末日（含）',age:'优先填出生区间，明确不限年龄才填符合',...choices},
  rules:'筛查全国国考省考、事业编、央企和地方国企社招。轮机工程本科、工学学士、非应届、无船员证，年龄以页面设置复算。若仅有年龄上限且未指定基准日，可用 under 填周岁上限（不含），以报名起止年保守估计。不得推断满足证书、户籍、经历、政治面貌等。缺失条件留待核实。仅录入真实在招或即将报名岗位，不能把公告当成岗位。查不到时写明局限，禁止虚构。'
}
async function read() {
  const {results}=await env.DB.prepare('SELECT id,payload,updated FROM recruitment').all()
  const meta=results.find(r=>r.id==='last')
  const time=beijing(Date.now())
  return {updated:meta?.updated,summary:meta?.payload,
    jobs:results.filter(r=>r.id!=='last').map(r=>({...JSON.parse(r.payload),key:r.id})).filter(j=>current(j,time))}
}
export async function GET(req){
  const data=await read()
  return answer(req.headers.get('x-recruitment')==='1'?{...data,contract}:data)
}
export async function POST(req){
  // Only Sites service requests on this owner-private site. Never accept a browser session.
  const h=req.headers
  if(h.has('origin')||h.has('sec-fetch-site')||h.has('oai-authenticated-user-id')||
    h.has('oai-authenticated-user-email')||h.get('x-recruitment')!=='1')return answer({error:'仅允许后台任务更新'},403)
  const raw=await req.text()
  if(raw.length>400000)return answer({error:'请分批提交'},413)
  let input
  try {input=JSON.parse(raw)} catch {return answer({error:'需要 JSON'},400)}
  const parsed=update.safeParse(input)
  if(!parsed.success)return answer({error:parsed.error.issues.slice(0,6)},400)
  const {jobs,summary,closed}=parsed.data
  const stamp=beijing(Date.now()), today=stamp.slice(0,10)
  const db=env.DB, write=db.prepare('INSERT INTO recruitment(id,payload,updated) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated=excluded.updated')
  const changes=[db.prepare("DELETE FROM recruitment WHERE id!='last' AND updated < ? AND COALESCE(NULLIF(json_extract(payload,'$.end'),''),'0000') < ?").bind(beijing(Date.now()-8*86400000),today)]
  for(const j of jobs){
    if(!current({...j,checked:today},stamp))return answer({error:'报名已截止',title:j.title},400)
    changes.push(write.bind(keyOf(j),JSON.stringify({...j,checked:today}),stamp))
  }
  for(const key of closed)changes.push(db.prepare("DELETE FROM recruitment WHERE id=? AND id!='last'").bind(key))
  changes.push(write.bind('last',summary,stamp))
  await db.batch(changes)
  return answer({updated:stamp,active:(await read()).jobs.length})
}
