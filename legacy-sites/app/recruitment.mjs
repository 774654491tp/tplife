import {kinds, majors, education, identity, certificates, other, qualify, ymd, left} from './core.mjs'

export const groups = ['公务员','事业单位','央企','地方国企']
export const group = job => ['国考','省考'].includes(job.kind) ? '公务员' : job.kind
export const choices = {kind:kinds, major:majors, edu:education, who:identity, cert:certificates, other}
export function keyOf(j) {
  return JSON.stringify([j.kind,j.year,j.unit,j.code || [j.title,j.city]]).normalize('NFKC').replace(/\s/g,'')
}
export const beijing = now => new Date(now+28800000).toISOString().slice(0,16)
export function current(j, time) {
  return j.end ? j.end+'T'+(j.until||'23:59') >= time : j.checked >= ymd(new Date(Date.parse(time+'+08:00')-7*86400000))
}

export function candidates(jobs, prefs, now) {
  const time=beijing(now), today=time.slice(0,10)
  return jobs.filter(j=>current(j,time)).map(j=>{
    const result=qualify(j,prefs)
    const uncertain=!j.end || (j.end===today && !j.until)
    const match=uncertain && result.label==='初筛匹配'
      ? {label:'待核实',info:'请确认报名截止时间'} : result
    return {...j, ...match, category:group(j), soon:left(j,today)<7, future:j.start>today}
  }).filter(j=>j.label!=='不符合').sort((a,b)=>(a.end||'9999').localeCompare(b.end||'9999') ||
    (a.until||'23:59').localeCompare(b.until||'23:59') || a.unit.localeCompare(b.unit,'zh'))
}

