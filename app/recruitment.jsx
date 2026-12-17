'use client'
import {useState,useEffect,useMemo} from 'react'
import {ExternalLink,RefreshCw,Plus,Check,Search} from 'lucide-react'
import {groups,candidates,keyOf} from './recruitment.mjs'
import {ymd} from './core.mjs'

export default function Recruitment({now,prefs,saved,add}) {
  const [feed,setFeed]=useState(null),[failed,fail]=useState(false),[loading,load]=useState(false)
  const [type,choose]=useState('全部'),[filter,select]=useState('全部岗位'),[query,search]=useState('')
  const [round,refresh]=useState(0), minute=Math.floor(now/60000)
  useEffect(()=>{
    const controller=new AbortController()
    load(true)
    fetch('/api/recruitment',{cache:'no-store',signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(data=>{if(!controller.signal.aborted){setFeed(data);fail(false)}})
      .catch(()=>{if(!controller.signal.aborted)fail(true)})
      .finally(()=>{if(!controller.signal.aborted)load(false)})
    const timer=setTimeout(()=>refresh(n=>n+1),900000)
    return ()=>{controller.abort();clearTimeout(timer)}
  },[round])
  const jobs=useMemo(()=>candidates(feed?.jobs||[],prefs,minute*60000),[feed,prefs,minute])
  const scoped=jobs.filter(j=>type==='全部'||j.category===type)
  const metrics={'全部岗位':scoped,'初筛匹配':scoped.filter(j=>j.label==='初筛匹配'),
    '待核实':scoped.filter(j=>j.label==='待核实'),'7 天内截止':scoped.filter(j=>j.soon)}
  const visible=metrics[filter].filter(j=>[j.unit,j.title,j.code,j.city,j.note].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const known=visible.filter(j=>j.count)
  const tracked=new Set(saved.map(keyOf))
  return <div className="recruit">
    <div className="row heading"><h1>全国招录</h1><button className="soft" disabled={loading} onClick={()=>refresh(n=>n+1)}><RefreshCw/>{loading?'读取中':'刷新列表'}</button></div>
    <p className="tip">{prefs.birthday||(prefs.year?prefs.year+' 年出生':'出生日期待核实')}，按轮机工程本科、工学学士、非应届、无船员证初筛。资格以招录单位审核为准。</p>
    {failed&&<p role="alert">读取失败，请刷新列表重试。{feed&&'当前显示上次读取的结果。'}</p>}
    {feed&&<>
      <section className="card census">
        <div className="row wrap"><h2>岗位统计</h2><span className="caption">{feed.updated?'上次检索 '+feed.updated.replace('T',' ')+'（北京时间）':'等待首次检索'}</span></div>
        {feed.updated&&feed.updated.slice(0,10)<ymd(new Date(now-86400000))&&<p role="alert">检索结果超过一天未更新，请核对原公告。</p>}
        <div className="recruit-types">{['全部',...groups].map(g=><button key={g} aria-pressed={type===g} onClick={()=>{choose(g);select('全部岗位');search('')}}>{g} {g==='全部'?jobs.length:jobs.filter(j=>j.category===g).length}</button>)}</div>
        <div className="recruit-counts">{Object.entries(metrics).map(([k,list])=><button key={k} aria-pressed={filter===k} onClick={()=>select(k)}><span>{k}</span><b>{list.length}</b></button>)}</div>
        <p className="caption">{feed.summary} 仅统计已收录且未过期的岗位，含预告。未列截止日的岗位保留 7 天，临期数与资格分类有重叠。</p>
      </section>
      <section className="card">
        <div className="row wrap"><h2>{filter} · {visible.length} 岗</h2>
          <label className="search"><Search/><input aria-label="搜索全国招录" placeholder="地区、单位、岗位或代码" value={query} onChange={e=>search(e.target.value)}/></label>
        </div>
        {!!visible.length&&<p className="caption">按截止时间排序　{known.length?'已公布名额合计 '+known.reduce((n,j)=>n+j.count,0)+' 人':'名额待确认'}{known.length>0&&known.length<visible.length?'，另有 '+(visible.length-known.length)+' 岗未公布人数':''}</p>}
        {!visible.length&&<div className="blank"><b>暂无符合条件的岗位</b>可切换类别或查看其他筛选结果。<button className="text" onClick={()=>{choose('全部');select('全部岗位');search('')}}>重置筛选</button></div>}
        {visible.map(j=><article key={j.key}>
          <div className="row wrap"><h3>{j.title} {j.count&&<small>招 {j.count} 人</small>}</h3><span className={'tag '+j.label}>{j.label}</span></div>
          <p>{j.unit} · {j.city}</p>
          <small>{j.kind}　{j.year} 年度　{j.code&&'代码 '+j.code+'　'}{j.major}　{j.checked} 核对</small>
          <p className="reason">{j.info}</p><p className="notes">{j.note}</p>
          <div className="row wrap"><b className={j.soon?'urgent':'caption'}>{j.future?j.start+' 开始 · ':''}{j.end?j.end+' '+(j.until||'')+' 截止':'截止时间待核实'}</b>
            <div className="actions"><a href={j.url} target="_blank" rel="noreferrer">公告原文<ExternalLink/></a>
              {tracked.has(keyOf(j))?<span className="caption"><Check size={16}/> 已加入</span>:<button className="soft" onClick={()=>{
                const {key,label,info,category,soon,future,...row}=j
                add({...row,phase:'关注中',note:row.note+(j.until?' 报名截止时刻 '+j.until+'（北京时间）。':'')})
              }}><Plus/>加入岗位库</button>}</div></div>
        </article>)}
      </section>
    </>}
  </div>
}
