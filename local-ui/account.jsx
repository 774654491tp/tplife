import {useEffect, useState, useRef} from 'react'
import {UserRound, X, LogOut, KeyRound, Upload} from 'lucide-react'
import Desk from '../app/desk.jsx'
import './account.css'

async function api(path, data, token='1') {
  const response = await fetch('/api/auth/'+path, {
    cache:'no-store', ...(data ? {method:'POST',headers:{'Content-Type':'application/json','X-Life':token},
      body:JSON.stringify(data)} : {})
  })
  if(path==='me' && response.status===401) return null
  if(!response.ok) {
    const messages={
      400: path==='password'?'新密码需要 8～128 个字符，且不能与原密码相同。':'请检查用户名和密码格式。',
      401: path==='password'?'当前密码不正确或登录已过期。':'用户名或密码不正确。',
      403:'登录状态发生变化，请刷新后重试。',
      409:'这个用户名已被使用，请换一个。',
      429:'操作过于频繁，请稍后再试。'
    }
    throw Error(messages[response.status]||'请求失败，请稍后重试。')
  }
  return response.status===204 ? null : response.json()
}

function Credentials({mode, user, onChange, setMode}) {
  const [error,setError]=useState(''), [busy,setBusy]=useState(false)
  const register=mode==='register', change=mode==='password'
  async function submit(event){
    event.preventDefault()
    const data=Object.fromEntries(new FormData(event.currentTarget))
    if((register||change) && data.confirm!==(change?data.newPassword:data.password)) {
      setError('两次输入的密码不一致。')
      return
    }
    delete data.confirm
    setBusy(true)
    setError('')
    try { onChange(await api(mode,data,user?.csrf)) }
    catch(e){setError(e instanceof TypeError?'暂时无法连接，请检查网络。':e.message)}
    finally {setBusy(false)}
  }
  return <form onSubmit={submit} className="credentials">
    {!change && <label>用户名<input required autoComplete="username" name="username" minLength={2} maxLength={32}
      placeholder="2～32 位中文、字母、数字或下划线" /></label>}
    <label>{change?'当前密码':'密码'}<input required type="password" name={change?'currentPassword':'password'}
      autoComplete={register?'new-password':'current-password'} minLength={register?8:1} maxLength={128}
      placeholder={register?'至少 8 个字符':'请输入密码'}/></label>
    {change && <label>新密码<input type="password" name="newPassword" autoComplete="new-password" minLength={8}
      maxLength={128} placeholder="至少 8 个字符" required/></label>}
    {(change||register)&&<label>确认{change?'新':''}密码<input type="password" name="confirm"
      autoComplete="new-password" maxLength={128} placeholder="请再输入一次" required/></label>}
    {error&&<p role="alert">{error}</p>}
    <button type="submit" className="primary" disabled={busy}>{busy?'请稍候…':change?'保存新密码':register?'注册并进入日历':'登录'}</button>
    {!change && <button className="text" type="button" disabled={busy} onClick={()=>setMode(register?'login':'register')}>
      {register?'已有账号？去登录':'还没有账号？注册'}</button>}
  </form>
}

function Profile({user,onChange,logout}){
  const dialog=useRef(null)
  const [edit,setEdit]=useState(false),[notice,setNotice]=useState('')
  async function upload(e){
    const file=e.target.files?.[0]
    e.target.value=''
    if(!file)return
    try{
      const body=JSON.parse(await file.text())
      if(!Array.isArray(body.jobs) || !body.summary) throw Error()
      if(!confirm('将更新所有账号共享的全国招录列表，确认提交 '+body.jobs.length+' 个岗位吗？'))return
      const res=await fetch('/api/recruitment',{method:'POST',headers:{'Content-Type':'application/json',
        'X-Life':user.csrf,'X-Recruitment':'1'},body:JSON.stringify(body)})
      if(!res.ok)throw Error()
      setNotice('已更新，共 '+(await res.json()).active+' 岗。请在全国招录页刷新列表。')
    } catch {setNotice('上传失败，请检查登录状态、岗位内容与截止时间。')}
  }
  return <>
    <button aria-label="我的账号" title={user.username} onClick={()=>{setEdit(false);setNotice('');dialog.current.showModal()}}><UserRound/></button>
    <dialog ref={dialog} className="profile-dialog">
      <div className="row title"><h2>{edit?'修改密码':'我的账号'}</h2><button aria-label="关闭" onClick={()=>dialog.current.close()}><X/></button></div>
      <div className="profile-body">
        <strong>{user.username} · {user.admin?'管理员':'普通用户'}</strong>
        {edit?<Credentials mode="password" user={user} onChange={u=>{dialog.current.close();onChange(u)}}/>:<>
          <button className="soft" onClick={()=>setEdit(true)}><KeyRound/>修改密码</button>
          {user.admin&&<label className="job-import"><Upload size={17}/> 更新全国招录（JSON）<input type="file" accept=".json" onChange={upload}/></label>}
          {notice && <p role="status">{notice}</p>}
          <button className="text" onClick={logout}><LogOut/>退出登录</button>
        </>}
      </div>
    </dialog>
  </>
}

export default function AccountApp(){
  const [user,setUser]=useState(undefined),[mode,setMode]=useState('login'),[failed,setFailed]=useState(false)
  useEffect(()=>{
    let alive=true
    const check=()=>api('me').then(next=>{
      if(!alive)return
      setFailed(false)
      setUser(old=>old?.csrf===next?.csrf && old!==undefined?old:next)
    }).catch(()=>{if(alive)setFailed(true)})
    check()
    const focus=()=>{if(!document.hidden)check()}
    document.addEventListener('visibilitychange',focus)
    window.addEventListener('pageshow',check)
    window.addEventListener('storage',check)
    return ()=>{alive=false;document.removeEventListener('visibilitychange',focus);window.removeEventListener('pageshow',check);window.removeEventListener('storage',check)}
  },[])
  function change(next){
    setMode('login')
    setUser(next)
    try {localStorage.setItem('life.auth.event',crypto.randomUUID())}catch{}
  }
  async function logout(){
    try{change(await api('logout',{},user.csrf))}
    catch{location.reload()}
  }
  if(user===undefined)return <div className="loading">{failed?<button onClick={()=>location.reload()}>连接失败，重新加载</button>:'正在读取账号…'}</div>
  if(user&&!user.changeRequired)return <Desk key={user.csrf} local account={user}
    accountButton={<Profile user={user} onChange={change} logout={logout}/>} expire={()=>location.reload()}/>
  const page=user?'password':mode
  return <main className="account-page">
    <section className="account-card">
      <div className="brand"><img src="/favicon.svg" alt=""/>上岸日历</div>
      <h1>{user?'设置新密码':page==='login'?'欢迎回来':'注册账号'}</h1>
      <p>{user?'首次登录请先修改初始密码，再进入日历。':page==='login'?'登录后继续你的备考计划。':'每个账号独立保存学习记录、设置和收藏。'}</p>
      <Credentials key={page} mode={page} user={user} onChange={change} setMode={setMode}/>
      {user&&<button className="text" onClick={logout}>退出登录</button>}
    </section>
  </main>
}
