export const subjects=['资料分析','判断推理','言语理解','数量关系','常识与政治理论','申论','职测','综合应用能力','综合知识','行测模考','事业编模考','面试','选岗与复盘','其他']
export const phases=['关注中','准备报名','已报名','已缴费','待笔试','待面试','已录用','已结束','已放弃']
export const kinds=['国考','省考','事业单位','央企','地方国企']
export const majors=['待核实','专业不限','轮机工程','交通运输类（目录含轮机工程）','工学门类','仅计算机类','其他专业不符']
export const education=['待核实','本科及学士可报','大专及以上且无学位限制','须硕士及以上','其他学历不符']
export const identity=['待核实','社会人员可报','仅限应届','限特定身份']
export const certificates=['待核实','无要求或已满足','需船员适任证书','缺少其他证书']
export const other=['待核实','已核实，符合','已核实，不符合']
export const empty={prefs:{hours:8,days:5,year:null,birthday:'',when:'20:00'},logs:[],tasks:[],removed:[],jobs:[]}
export function qualify(j,p){
 const fail=[],check=[]
 for(const [key,options,label,blocked] of [['major',majors,'专业',[5,6]],['edu',education,'学历学位',[3,4]],['who',identity,'身份',[2]],['cert',certificates,'证书',[2,3]],['other',other,'户籍、经历、政治面貌等', [2]]]){
 const val=options.indexOf(j[key]);if(blocked.includes(val))fail.push(label+'不符');else if(val<=0||(key==='who'&&val===3))check.push(label)
 }
 if(j.age==='不符合')fail.push('年龄不符')
 else if(j.age!=='符合'){
 if(!p.birthday&&!p.year)check.push('出生日期')
 else if(!j.from&&!j.to&&j.under&&j.end){
 const born=Number(p.birthday?.slice(0,4)||p.year)
 if(j.start&&Number(j.start.slice(0,4))-born-1>j.under)fail.push('年龄不符')
 else if(Number(j.end.slice(0,4))-born>=j.under)check.push('年龄计算基准日')
 }
 else if(!j.from&&!j.to)check.push('出生区间')
 else{
 const y=p.birthday?.slice(0,4)||String(p.year)
 const lo=p.birthday||y+'-01-01',hi=p.birthday||y+'-12-31'
 if((j.from&&hi<j.from)||(j.to&&lo>j.to))fail.push('年龄不符')
 else if((j.from&&lo<j.from)||(j.to&&hi>j.to))check.push('完整生日')
 }}
 return {label:fail.length?'不符合':check.length?'待核实':'初筛匹配',info:fail.length?fail.join('、'):check.length?'请核对'+check.join('、'):'已填条件均匹配，以单位资格审查为准'}
}
export const samples=[
 ['防城港市交通运输综合行政执法支队','专技岗②','广西防城港','1450600060',2,2,0,0,'https://www.fenbi.com/page/positions/4/494307?department=防城港市交通运输局','本科及以上，明确列轮机工程。需查资格证、身份、随船要求及编制。'],
 ['柳城县劳动保障维权中心','管理岗','广西柳州','1450200474',2,1,0,0,'https://www.fenbi.com/page/positions/4/489992?page=3&region=785','本科及以上。核定向、户籍、服务期。'],
 ['武威市机关事务管理局','一级科员','甘肃武威','1538',1,1,2,0,'https://ah.huatu.com/zw/gszw/2026/1538.html','仅面向应届毕业生。'],
 ['舟山海事局','一级行政执法员（四）','浙江舟山','300110003004',0,2,0,2,'https://www.tygwy.com/article/2026/355016.html','2027 年度国考。英语四级425分及以上，要求有效无限航区三管轮及以上适任证书。']
].map(([unit,title,city,code,k,m,w,c,url,note],i)=>({unit,title,city,code,kind:kinds[k],major:majors[m],who:identity[w],cert:certificates[c],url,note,year:i===3?'2027':'2026',sample:true,id:'sample'+i}))
export const ymd=(d=new Date())=>new Date(+d+28800000).toISOString().slice(0,10)
export const shift=(s,n)=>ymd(new Date(Date.parse(s)+86400000*n))
export const dow=s=>(new Date(s).getUTCDay()+6)%7
export const dayTasks=(d,date)=>[
 ...[[[0,40],[1,30],[12,20]],[[7,40],[6,25]],[[2,35],[0,30],[4,20]],[[5,45],[1,30]],[],[[9,120],[12,15]],[[7,40],[3,15],[12,15]]][dow(date)].map(([k,min],i)=>({id:date+'-'+i,date,subject:subjects[k],min,title:['资料分析专项练习','判断推理训练','言语理解专项练习','数量关系基础题','常识与政治理论积累','申论概括与表达','职测限时练习','综合应用能力练习','','行测全真模拟','','','错题复盘与查岗'][k]})).filter(t=>!d.removed.includes(t.id)),...d.tasks.filter(t=>t.date===date)]
export const left=(j,today)=>j.end?(Date.parse(j.end)-Date.parse(today))/86400000:Infinity
export const status=(j,today)=>j.sample?'历史参考':j.phase==='已放弃'||j.phase==='已结束'||j.phase==='已录用'?j.phase:left(j,today)<0?'报名已截止':j.start>today?'未开始':!j.end?'待补日期':left(j,today)===0?'今日截止':'剩 '+left(j,today)+' 天'
export function upcoming(jobs,today){
 return jobs.filter(j=>phases.indexOf(j.phase)<6).flatMap(j=>[...(phases.indexOf(j.phase)<2?[[j.start,'开始报名'],[j.end,'报名截止']]:[]),...(j.phase==='已报名'?[[j.pay,'缴费截止']]:[]),[j.exam,'考试']].filter(([s])=>s&&s>=today).map(([s,name])=>({s,name,j}))).sort((a,b)=>a.s.localeCompare(b.s))
}

