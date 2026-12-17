'use client'
import Recruitment from './recruitment.jsx'
import './recruitment.css'
import {useState as state,useEffect,useRef} from 'react'
import {BookOpen,ChartNoAxesCombined,CalendarDays,Settings,Bell,Plus,Target,Check,Clock3,BriefcaseBusiness,Flame,Search,ExternalLink,SquarePen,Trash2,ChevronLeft,ChevronRight,X,Timer,Pause,Play,RotateCcw,FileDown,NotebookPen,ClipboardCheck,LibraryBig,Flag,CalendarClock,Ellipsis,AlarmClock,SlidersHorizontal,FolderOpen,CloudCheck,ScrollText,PenLine} from 'lucide-react'
import {subjects,phases,kinds,majors,education,identity,certificates,other,empty,qualify,samples,ymd,shift,dow,dayTasks,left,status,upcoming} from './core.mjs'
const num=n=>String(n).padStart(2,'0'),md=s=>+s.slice(5,7)+'月'+(+s.slice(-2))+'日',duration=n=>(n>=60?Math.floor(n/60)+'小时':'')+(n%60||!n?n%60+'分钟':''),days='一二三四五六日'
const uid=()=>crypto.randomUUID()
const tabs=['今日计划','学习记录','岗位库','全国招录'],icons=[CalendarDays,ChartNoAxesCombined,BriefcaseBusiness,Search]
const opts=a=>a.map(k=><option key={k}>{k}</option>)
const safe=url=>/^https?:\/\//i.test(url||'')
const subjectIcon=s=>{let n=subjects.indexOf(s),Icon=[ChartNoAxesCombined,Target,BookOpen,PenLine][n%4]||NotebookPen;return <span className={'glyph g'+(n%4)}><Icon size={22}/></span>}
const first=s=>shift(s,-dow(s)),sum=ls=>ls.reduce((a,l)=>a+Number(l.min),0)
function accuracy(ls){let n=ls.reduce((a,l)=>a+Number(l.count||0),0);return n?Math.round(ls.reduce((a,l)=>a+Number(l.right||0),0)*100/n)+'%':'—'}
function saveFile(body,name,type='application/json'){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function calendar(events){
 let stamp=Date.now(),s='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//StudyCalendar//CN\r\n'
 for(let [i,[date,name]] of events.entries())s+=['BEGIN:VEVENT','UID:'+stamp+'-'+i+'@examdesk','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;TZID=Asia/Shanghai:'+date.replace(/[-:]/g,'')+'00','DURATION:PT30M','SUMMARY:'+name.replace(/[,;\\\n\r]/g,' '),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:备考提醒','TRIGGER:-PT10M','END:VALARM','END:VEVENT',''].join('\r\n')
 saveFile(s+'END:VCALENDAR\r\n','上岸日历提醒.ics','text/calendar;charset=utf-8')
}
export default function Desk({local=false,account,accountButton,expire}){
 const [d,set]=state(empty),[rev,version]=state(-1),[busy,wait]=state(false),[error,err]=state(''),[toast,say]=state(''),[tab,go]=state(0),[date,pick]=state(''),[now,tick]=state(0),[modal,show]=state(null),[timer,clock]=state(null),[q,query]=state({}),[subject,sub]=state(''),[period,range]=state('本周')
 const native=useRef(),msg=useRef()
 async function read(){try{let res=await fetch('/api/plan',{cache:'no-store'});if(local&&[401,403].includes(res.status))return expire();if(!res.ok)throw Error();let t=await res.json();set(t.data||empty);version(t.rev);err('')}catch{err(local?'请检查本地 Spring Boot 服务是否已启动。':'读取失败，请检查网络或登录状态后重试。')}}
 async function restore(event){
   const file=event.target.files?.[0]
   event.target.value=''
   if(!file||busy)return
   try{
     if(file.size>5000000)throw Error()
     const {prefs,tasks,logs,jobs,removed}=JSON.parse(await file.text())
     if(!prefs||!(prefs.hours>0)||!(prefs.days>0)||typeof prefs.when!=='string'||
       ![tasks,logs,jobs,removed].every(Array.isArray)||
       ![...tasks,...logs,...jobs].every(row=>typeof row?.id==='string')||
       !logs.every(row=>typeof row.date==='string'&&Number.isFinite(+row.min))||
       !removed.every(id=>typeof id==='string'))throw Error()
     if(!window.confirm('将导入 '+logs.length+' 条学习记录、'+tasks.length+' 个任务和 '+jobs.length+' 个岗位，覆盖本地数据。继续吗？'))return
     await commit({prefs,tasks,logs,jobs,removed},'已导入本地备份',()=>{clock(null);pick('');query({});go(0)})
   }catch{err('无法读取备份，请选择上岸日历导出的 JSON 文件。')}
 }
 useEffect(()=>{tick(Date.now());read();let t=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(t)},[])
 useEffect(()=>{if(modal)native.current?.showModal()},[modal])
 function flash(t){say(t);clearTimeout(msg.current);msg.current=setTimeout(()=>say(''),2800)}
 function open(kind,v={}){err('');show({kind,v})}
 function close(){if(!busy){show(null);err('')}}
 async function commit(patch,text='已保存',finish){
 if(busy||rev<0)return;wait(true);err('')
 try{let data={...d,...patch},r=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json','x-plan':'1',...(account?{'X-Life':account.csrf}:{})},body:JSON.stringify({rev,data})})
 if(local&&[401,403].includes(r.status))return expire();if(!r.ok)throw Error(r.status===409?'其他页面已有更新。请刷新后重试。':r.status===413?'记录空间不足，请先导出备份。':'保存失败，请检查连接后重试。')
 version((await r.json()).rev);set(data);show(null);flash(text);finish?.()
 }catch(e){err(e.message||'暂时无法保存')}finally{wait(false)}
 }
 if(!now||rev<0)return <div className="loading"><img width="54" src="/favicon.svg"/><h2>上岸日历</h2>{error||'正在读取备考计划…'}{error&&<button onClick={read}>重新加载</button>}</div>
 const today=ymd(new Date(now)),at=date||today,week=first(at),weekDays=Array.from({length:7},(_,i)=>shift(week,i)),tasks=dayTasks(d,at),logs=d.logs,logged=t=>logs.find(l=>l.task===t.id),done=tasks.filter(logged).length,wl=logs.filter(l=>weekDays.includes(l.date)),minutes=sum(wl),wd=new Set(wl.map(l=>l.date)).size,p=d.prefs,pct=Math.round(minutes/(p.hours*60)*100),alerts=upcoming(d.jobs,today)
 const daily=s=>logs.filter(l=>l.date===s),actual=daily(at),live=d.jobs.filter(j=>left(j,today)>=0&&qualify(j,p).label==='初筛匹配'&&phases.indexOf(j.phase)<2)
 let streak=0;for(let s=daily(today).length?today:shift(today,-1);daily(s).length;s=shift(s,-1))streak++
 const log=(v={})=>open('记录学习',{date:at>today?today:at,min:30,...v})
 const kind=modal?.kind,v=modal?.v||{},edit=(k,r)=>open(k,r),off=()=>show(null)
 const elapsed=timer?timer.spent+(timer.start?Math.max(0,Math.floor((now-timer.start)/1000)):0):0
 const timeString=num(Math.floor(elapsed/60))+':'+num(elapsed%60)
 function start(){if(!timer)clock({start:Date.now(),spent:0});open('专注计时')}
 function del(k,entry){open('确认删除',{k,entry})}
 function submit(ev){
 ev.preventDefault();let z=Object.fromEntries(new FormData(ev.currentTarget));let row={...v,...z,id:v.id||uid()},up=(k,item=row)=>v.id?d[k].map(t=>t.id===v.id?item:t):[item,...d[k]]
 if(kind==='确认删除'){
 const {k,entry:e}=v
 if(k==='tasks'&&!d.tasks.some(t=>t.id===e.id))return commit({removed:[...d.removed,e.id]},'已移除任务')
 return commit({[k]:d[k].filter(t=>t.id!==e.id)},'已删除')
 }
 if(kind==='备考设置')return commit({prefs:{...z,year:z.birthday?Number(z.birthday.slice(0,4)):null,hours:+z.hours,days:+z.days}})
 if(kind==='学习任务'){
 if(!z.title.trim())return err('请填写任务名称')
 let changed=d.tasks.some(t=>t.id===v.id)
 return commit({tasks:changed?up('tasks'):[{...row,id:uid()},...d.tasks],removed:v.id&&!changed?[...d.removed,v.id]:d.removed},'计划已更新')
 }
 if(kind==='记录学习'){
 if(z.date>today)return err('不能提前打卡')
 if((z.count==='')!==(z.right==='')||Number(z.right)>Number(z.count))return err('请同时填写题数和答对数，答对数不能超过题数。')
 if(v.task&&z.date!==v.date)return err('关联任务的日期不能修改')
 if(sum(daily(z.date).filter(x=>x.id!==v.id))+(+z.min)>1440)return err('单日学习时间超过 24 小时')
 let {timed,...item}=row
 return commit({logs:up('logs',item)},'已记录 '+duration(+z.min),()=>{if(timed)clock(null);if(tab===0)pick(z.date===today?'':z.date)})
 }
 if(kind==='岗位信息'){
 if(!z.unit.trim()||!z.title.trim())return err('请填写单位和岗位')
 if(z.start&&z.end&&z.start>z.end||z.from&&z.to&&z.from>z.to)return err('日期顺序有误，请核对。')
 if(z.url&&!safe(z.url))return err('请填写以 https:// 或 http:// 开头的公告网址。')
 if(d.jobs.some(j=>j.id!==v.id&&j.unit===z.unit&&j.kind===z.kind&&j.year===z.year&&((z.code&&j.code===z.code)||(!z.code&&!j.code&&z.title===j.title&&z.city===j.city))))return err('已存在相同年度和单位的岗位，请检查岗位代码。')
 return commit({jobs:up('jobs',row)},'岗位已保存',()=>{if(!v.id)query({})})
 }
 }
 function field(name,label,type='text',def='',full=false,extra={}){
 const props={name,defaultValue:v[name]??def,...extra}
 return <label className={full?'wide':''}>{label}{Array.isArray(type)?<select {...props}>{opts(type)}</select>:type==='area'?<textarea rows="3" maxLength={1400} {...props}/>:<input type={type} maxLength={180} {...props}/>}</label>
 }
 const req={required:true},inputNum=(name,label,min,max,def,required=false)=>field(name,label,'number',def,false,{min,max,required})
 function form(){
 if(kind==='学习任务')return <>{field('title','任务名称','text','',true,req)}{field('subject','科目',subjects,'资料分析')}{inputNum('min','计划分钟',1,1440,30,true)}{field('date','计划日期','date',at,true,req)}</>
 if(kind==='记录学习')return <>{field('date','学习日期','date',today,false,{max:today,readOnly:!!v.task,...req})}{field('subject','学习科目',subjects,'资料分析')}{inputNum('min','用时（分钟）',1,1440,30,true)}{field('title','学习内容（选填）','text','',false,{placeholder:'如 2026 年省考真题'})}{inputNum('count','练习题数（选填）',1,5000,'')}{inputNum('right','答对题数（选填）',0,5000,'')}{field('note','复盘笔记','area','',true,{placeholder:'卡在哪里？下次要练什么？'})}</>
 if(kind==='备考设置')return <><p className="wide tip">每周学习和选岗合计 8 小时，另外留出 4 小时求职。可按工作安排调整。</p>{inputNum('hours','每周目标（小时）',1,168,8,true)}{inputNum('days','每周打卡天数',1,7,5,true)}{field('when','提醒时间（北京时间）','time','20:00',false,req)}{field('birthday','出生日期（选填）','date','',false,{max:today})}<p className="wide tip">未填写出生日期时年龄待核实。示例按轮机工程本科、工学学士、非应届、无船员证筛选。生日仅用于判断年龄边界。保存后在铃铛里导出提醒。</p><button type="button" className="wide soft" onClick={()=>saveFile(JSON.stringify(d,null,2),'备考记录-'+today+'.json')}><FileDown/>导出全部记录</button></>
 if(kind==='岗位信息')return <>{field('unit','招录单位 *','text','',true,req)}{field('title','岗位名称 *','text','',false,req)}{field('code','岗位代码')}{field('city','省市或区县')}{field('year','招录年度','number',today.slice(0,4),false,{min:2000,max:2100,...req})}{field('kind','招录类别',kinds,'省考')}{field('phase','跟进状态',phases,'关注中')}{field('url','公告链接','url','',true,{placeholder:'https://…',maxLength:1500})}<h3 className="wide">资格初筛</h3>{field('major','专业要求',majors,majors[0])}{field('edu','学历学位',education,education[0])}{field('who','身份要求',identity,identity[0])}{field('cert','证书要求',certificates,certificates[0])}{field('age','年龄核验',['按出生区间判断','符合','不符合'],'按出生区间判断')}{field('other','户籍、经历等其他限制',other,other[0])}{field('from','最早出生日期（含）','date')}{field('to','最晚出生日期（含）','date')}<p className="wide tip">按公告填写允许的出生范围。手动选择年龄符合或不符合会覆盖区间计算。未核实项不会自动通过。</p><h3 className="wide">时间与备注</h3>{field('start','开始报名','date')}{field('end','报名截止','date')}{field('pay','缴费截止','date')}{field('exam','考试日期','date')}{field('note','备注与核实记录','area','',true,{placeholder:'截止时刻、资格复审材料、服务期、联系电话…'})}</>
 }
 const reminder=()=> <>{!alerts.length&&<div className="blank"><CalendarClock/><b>暂无近期日程</b>录入岗位日期后，报名、缴费和考试提醒会出现在这里。</div>}{alerts.slice(0,kind==='提醒中心'?1000:3).map(a=><button className="alert" key={a.j.id+a.name} onClick={()=>open('岗位信息',a.j)}><b>{md(a.s)}</b><span>{a.j.unit}<small>{a.j.title} · {a.name}</small></span></button>)}</>
 const ring=(val,max,cap)=> <div className="ring" style={{background:'conic-gradient(#187459 '+Math.min(100,val/max*100)+'%,#eaf0ec 0)'}}><div><strong>{Math.round(val/max*100)}%</strong><small>{cap}</small></div></div>
 function home(){return <>
 <section className="hero"><div className="date"><CalendarDays/>{today.slice(0,4)}年{md(today)}　星期{days[dow(today)]}</div>
 <h1>{+new Date(now+28800000).getUTCHours()<12?'早上好':new Date(now+28800000).getUTCHours()<18?'下午好':'晚上好'}，{account?.username||'备考人'}</h1>
 <p>{daily(today).length?'今天已学 '+duration(sum(daily(today)))+'，每一步都算数。':dayTasks(d,today).length?'今天有 '+dayTasks(d,today).length+' 项学习任务，从第一项开始吧。':'今天是休整日，可以复盘错题或看看新岗位。'}</p>
 <div className="actions"><button className="primary" onClick={()=>log({date:today})}><Plus/>记录学习</button><button className="white" onClick={start}><Timer/>{timer?timeString:'专注计时'}</button></div></section>
 <div className="cols"><section className="card main"><div className="row"><h2>{at===today?'今日任务':md(at)+'任务'}<em>{done} / {tasks.length}</em></h2><button className="text" onClick={()=>open('学习任务',{date:at})}><Plus/>添加任务</button></div>
 <div className="week"><button aria-label="上一周" onClick={()=>pick(shift(at,-7))}><ChevronLeft/></button>{weekDays.map((s,i)=><button key={s} className={(s===at?'sel ':'')+(s===today?'today ':'')+(daily(s).length?'marked':'')} onClick={()=>pick(s===today?'':s)}><small>{days[i]}</small><b>{+s.slice(-2)}</b></button>)}<button aria-label="下一周" onClick={()=>pick(shift(at,7))}><ChevronRight/></button></div>
 <div className="row caption"><span>{md(at)}　计划 {duration(sum(tasks))}</span>{at===today?<span>已学习 {duration(sum(actual))}</span>:<button className="text" onClick={()=>pick('')}>回到今天</button>}</div>
 {!tasks.length&&<p className="blank">这一天没有任务，可以休息或自行添加。</p>}
 {tasks.map(t=>{const l=logged(t);return <div className={'task '+(l?'checked':'')} key={t.id}>
 <button className="box" disabled={at>today} aria-label={l?'查看打卡':'完成 '+t.title} onClick={()=>l?log(l):log({title:t.title,subject:t.subject,task:t.id,min:t.min})}>{l&&<Check/>}</button>{subjectIcon(t.subject)}
 <button className="desc" onClick={()=>l?log(l):open('学习任务',t)}><b>{t.title}</b><small>{t.subject}　<Clock3/>{l?'已学 ':''}{l?.min||t.min} 分钟</small></button>
 <button aria-label="任务选项" onClick={()=>open('任务选项',t)}><Ellipsis/></button></div>})}
 {!!actual.filter(l=>!l.task||!tasks.some(t=>t.id===l.task)).length&&<button className="text" onClick={()=>{range('全部');sub('');go(1)}}>查看其他学习记录</button>}
 </section><aside><section className="card"><div className="row"><h2>本周进度</h2><button aria-label="调整目标" onClick={()=>open('备考设置',p)}><SlidersHorizontal size={18}/></button></div>
 <div className="stats">{ring(minutes,p.hours*60,'时长达成')}<div><small>学习时长</small><div className="big">{+(minutes/60).toFixed(1)} <small>/ {p.hours} 小时</small></div><small>打卡天数</small><div className="big">{wd} <small>/ {p.days} 天</small></div></div></div>
 <div className="streak"><Flame/>连续打卡 <b>{streak}</b> 天<span>{pct>=100?'本周时长达标':minutes?'继续保持':'今天开始积累'}</span></div></section>
 <section className="card"><div className="row"><h2>报考提醒</h2><button className="text" onClick={()=>go(2)}>岗位库</button></div>
 <div className="numbers"><div><strong>{live.length}</strong>初筛匹配</div><div><strong>{d.jobs.filter(j=>left(j,today)>=0&&qualify(j,p).label==='待核实'&&phases.indexOf(j.phase)<2).length}</strong>待核实</div><div><strong>{alerts.filter(a=>a.s<=shift(today,7)).length}</strong>七天内日程</div></div>
 {alerts.length?reminder():<button className="soft full" onClick={()=>open('岗位信息')}><Plus/>录入岗位</button>}</section></aside></div></>}
 const filtered=logs.filter(l=>(!subject||l.subject===subject)&&(period==='全部'||l.date>=(period==='本周'?first(today):period==='本月'?today.slice(0,7)+'-01':shift(today,-29)))).sort((a,b)=>b.date.localeCompare(a.date))
 function history(){return <>
 <div className="row heading"><h1>学习记录</h1><button className="primary" onClick={()=>log({date:today})}><Plus/>记录学习</button></div>
 <section className="card"><div className="filters"><select aria-label="记录区间" value={period} onChange={e=>range(e.target.value)}>{opts(['本周','本月','近30天','全部'])}</select><select aria-label="筛选科目" value={subject} onChange={e=>sub(e.target.value)}><option value="">全部科目</option>{opts(subjects)}</select></div>
 <div className="numbers"><div><strong>{duration(sum(filtered))}</strong>累计时长</div><div><strong>{new Set(filtered.map(l=>l.date)).size}</strong>打卡天数</div><div><strong>{filtered.reduce((a,l)=>a+Number(l.count||0),0)}</strong>练习题数</div><div><strong>{accuracy(filtered)}</strong>正确率</div></div>
 {subjects.map(s=>{let n=sum(filtered.filter(l=>l.subject===s));return n>0&&<div className="bar" key={s}>{s}<div><i style={{width:n/sum(filtered)*100+'%'}}/></div>{duration(n)}</div>})}</section>
 <section className="card rest"><h2>打卡明细</h2>{!filtered.length&&<div className="blank"><NotebookPen/>没有符合条件的学习记录</div>}{filtered.map(l=><div key={l.id} className="task">{subjectIcon(l.subject)}<div className="desc"><b>{l.title||l.subject}</b><small>{l.date}　{l.subject}　{l.min} 分钟　{l.count?'答对 '+l.right+'/'+l.count+'（'+accuracy([l])+'）':''}</small>{l.note&&<p>{l.note}</p>}</div><button aria-label="修改记录" onClick={()=>log(l)}><SquarePen/></button><button aria-label="删除记录" onClick={()=>del('logs',l)}><Trash2/></button></div>)}</section></>}
 function jobs(){
 const base=q.history?samples:d.jobs,change=(k,value)=>query({...q,[k]:value})
 const list=base.filter(j=>(!q.key||[j.title,j.unit,j.code,j.city,j.note].join(' ').toLowerCase().includes(q.key.trim().toLowerCase()))&&(!q.result||qualify(j,p).label===q.result)&&['kind','major','city','phase'].every(k=>!q[k]||q[k]===j[k])&&(!q.due||(q.due==='报名中'?j.start&&j.start<=today&&j.end>=today:q.due==='7天内截止'?left(j,today)>=0&&left(j,today)<=7:q.due==='未截止'?j.end>=today:left(j,today)<0))).sort((a,b)=>left(a,today)-left(b,today))
 function select(k,title,data){return <select aria-label={title} value={q[k]||''} onChange={e=>change(k,e.target.value)}><option value="">{title}</option>{opts(data)}</select>}
 return <><div className="row heading"><h1>岗位库</h1><button className="primary" onClick={()=>open('岗位信息')}><Plus/>录入岗位</button></div>
 <section className="card"><div className="row"><div className="switch"><button className={!q.history?'on':''} onClick={()=>query({})}>我的岗位 {d.jobs.length}</button><button className={q.history?'on':''} onClick={()=>query({history:true})}>历史参考</button></div><button className="text" onClick={()=>open('备考设置',p)}><Settings/>个人条件</button></div>
 <p className="tip">{q.history?'以下为往年公告及职位库样本，不代表当前可报。':'手动录入公告后自动初筛。'} {p.birthday||(p.year?p.year+'年出生':'出生日期待核实')}，轮机工程本科，工学学士，非应届，无船员证。以当期公告和资格审查为准。</p>
 <div className="filters"><label className="search"><Search/><input placeholder="单位、岗位或代码" value={q.key||''} onChange={e=>change('key',e.target.value)}/></label>{select('result','全部资格',['初筛匹配','待核实','不符合'])}{select('kind','全部类别',kinds)}{select('city','全部地区',[...new Set(base.map(j=>j.city).filter(Boolean))])}{select('major','专业要求',majors)}{!q.history&&select('phase','跟进状态',phases)}{!q.history&&select('due','报名时间',['报名中','7天内截止','未截止','已截止'])}<button className="text" onClick={()=>query({history:q.history})}>清空筛选</button></div>
 <p className="caption">共 {list.length} 个岗位　按报名截止时间排序</p>
 {!list.length&&<div className="blank"><FolderOpen/><b>{base.length?'没有符合筛选条件的岗位':'录入你的第一个岗位'}</b>{!base.length&&<>把公告中的专业、年龄和截止日期填进来，系统会标出待核实的条件。<button className="soft" onClick={()=>query({history:true})}>查看历史样本</button></>}</div>}
 {list.map(j=>{const a=qualify(j,p);return <article key={j.id}><div className="row"><h3>{j.title} <small>{j.code}</small></h3><span className={'tag '+a.label}>{a.label}</span></div>
 <p>{j.unit}　{j.city}</p><small>{j.year} 年度　{j.kind}　{j.major}　{j.phase}</small><p className="reason">{a.info}</p>{j.note&&<p className="notes">{j.note}</p>}
 <div className="row wrap"><span className="caption">{status(j,today)}　{j.end||''}</span><div className="actions">{safe(j.url)&&<a href={j.url} target="_blank" rel="noopener noreferrer"><ExternalLink/>来源</a>}{!j.sample&&<><button className="text" onClick={()=>open('岗位信息',j)}><SquarePen/>编辑</button><button aria-label="删除岗位" onClick={()=>del('jobs',j)}><Trash2/></button></>}</div></div>
 </article>})}</section>
 <section className="card rest"><h2>查找招录公告</h2><div className="links">{[['国家公务员局','www.scs.gov.cn'],['广西人事考试网','www.gxpta.com.cn'],['甘肃组工网','www.gszg.gov.cn'],['柳州市人社局','rsj.liuzhou.gov.cn'],['武威市政府','www.gswuwei.gov.cn']].map(([n,u])=><a key={u} href={'https://'+u+'/'} target="_blank" rel="noreferrer">{n}<ExternalLink/></a>)}</div></section></>}
 const buttons=['确认删除','学习任务','记录学习','岗位信息','备考设置'].includes(kind)
 return <><header><div className="shell nav"><button className="brand" onClick={()=>{pick('');go(0)}}><img src="/favicon.svg" alt=""/>上岸日历</button><nav>{tabs.map((t,i)=>{const Icon=icons[i];return <button className={tab===i?'active':''} key={t} onClick={()=>go(i)}><Icon/>{t}</button>})}</nav>
 <div className="actions">{timer&&<button className="text" onClick={start}>{timeString}</button>}<button aria-label="提醒中心" className={'notify '+(alerts.some(a=>a.s<=shift(today,7))||!daily(today).length?'new':'')} onClick={()=>open('提醒中心')}><Bell/></button><button aria-label="备考设置" onClick={()=>open('备考设置',p)}><Settings/></button>{accountButton}</div></div></header>
 <main className="shell">{tab===3?<Recruitment now={now} prefs={p} saved={d.jobs} add={j=>open('岗位信息',j)}/>: [home,history,jobs][tab]()}<footer><CloudCheck/>{busy?'正在保存':account?'已保存至 '+account.username:'已保存至个人账户'}</footer></main>
 {toast&&<div role="status" className="toast">{toast}</div>}
 {modal&&<dialog ref={native} onCancel={e=>{e.preventDefault();close()}}><div className="row title"><h2>{v.id&&buttons?'编辑'+(kind==='记录学习'?'学习记录':kind):kind}</h2><button aria-label="关闭" onClick={close}><X/></button></div>
 <form key={kind} onSubmit={submit}>
 {kind==='确认删除'&&<p>确定删除「{v.entry.title||v.entry.subject}」吗？{v.k==='logs'?'关联任务将恢复为未打卡。':'已写入的学习记录会保留。'}</p>}
 {kind==='任务选项'&&<div className="stack">
 {logged(v)?<button type="button" className="soft" onClick={()=>log(logged(v))}>编辑打卡记录</button>:<><button type="button" className="primary" disabled={v.date>today} onClick={()=>log({task:v.id,title:v.title,min:v.min,subject:v.subject})}>完成并记录</button><button type="button" className="soft" onClick={()=>open('学习任务',v)}>编辑任务</button></>}
 <button type="button" onClick={()=>del('tasks',v)}>移除此任务</button></div>}
 {kind==='专注计时'&&<div className="focus"><Timer/><h1>{timeString}</h1><p>关闭弹窗可继续计时，刷新网页会结束本次计时。</p><div className="actions"><button type="button" className="soft" onClick={()=>clock({spent:elapsed,start:timer.start?0:Date.now()})}>{timer.start?<><Pause/>暂停</>:<><Play/>继续</>}</button><button className="primary" type="button" onClick={()=>{clock({spent:elapsed,start:0});log({date:today,min:Math.max(1,Math.round(elapsed/60)),timed:true})}}>结束并记录</button></div><button type="button" onClick={()=>{clock(null);off()}}>放弃本次计时</button></div>}
 {kind==='提醒中心'&&<><p className="tip">{daily(today).length?'今天已打卡，累计学习 '+duration(sum(daily(today)))+'。':'今天还没有打卡。先从 15 分钟练习开始。'}</p><h3>报考日程</h3>{reminder()}<h3>日历提醒</h3><p className="tip">导出后导入手机或电脑日历。学习提醒从今天起连续 30 天，每天 {p.when}，可在设置中调整。报考日程按当天上午 8 点提醒，截止日另提前一天提醒，请核实公告具体时刻。更新后需重新导入。</p><div className="stack"><button type="button" className="primary" onClick={()=>calendar(Array.from({length:30},(_,i)=>[shift(today,i)+'T'+p.when,'备考打卡 · 上岸日历']))}><FileDown/>导出学习提醒</button><button type="button" disabled={!alerts.length} className="soft" onClick={()=>calendar(alerts.flatMap(({s,name,j})=>[...(name.includes('截止')&&s>today?[[shift(s,-1)+'T08:00','明天'+name+' '+j.unit+' '+j.title]]:[]),[s+'T08:00',name+' '+j.unit+' '+j.title]]))}>导出报考日程</button></div></>}
 <div className="formgrid">{form()}
 {local&&kind==='备考设置'&&<label className="wide">导入备份（将替换本地记录，建议先导出）<input type="file" accept=".json,application/json" disabled={busy} onChange={restore}/></label>}
 </div>
 {error&&<p role="alert">{error}</p>}{buttons&&<div className="actions end"><button type="button" onClick={close}>取消</button><button type="submit" disabled={busy} className={kind==='确认删除'?'danger':'primary'}>{busy?'保存中…':kind==='确认删除'?'确认删除':kind==='记录学习'&&!v.id?'保存打卡':'保存'}</button></div>}</form></dialog>}</>
}
