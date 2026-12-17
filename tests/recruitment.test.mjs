import {test} from 'node:test'
import assert from 'node:assert/strict'
import {candidates,keyOf} from '../app/recruitment.mjs'
import {empty,qualify} from '../app/core.mjs'

const prefs={...empty.prefs,year:2000}
const example={kind:'国考',unit:'测试单位',title:'测试',year:'2026',city:'北京',major:'轮机工程',
  edu:'本科及学士可报',who:'社会人员可报',other:'已核实，符合',cert:'无要求或已满足',
  start:'2026-12-01',end:'2026-12-31',until:'17:00',under:27,checked:'2026-12-24'}
const at=(patch={},time='2026-12-25T00:00')=>candidates([{...example,...patch}],prefs,Date.parse(time+'+08:00'))
test('按北京时间截止且区分临期和报名预告',()=>{
  assert.equal(at()[0].soon,true)
  assert.equal(at({start:'2026-12-26'})[0].future,true)
  assert.equal(at({},'2026-12-31T16:59').length,1)
  assert.equal(at({},'2026-12-31T17:01').length,0)
  assert.equal(at({until:''},'2026-12-31T08:00')[0].label,'待核实')
  assert.equal(at({end:'',until:''},'2027-01-02T08:00').length,0)
})
test('资格不明不算匹配，排除确定不符',()=>{
  assert.equal(at()[0].label,'初筛匹配')
  assert.equal(at({other:'待核实'})[0].label,'待核实')
  assert.equal(at({who:'仅限应届'}).length,0)
  assert.equal(at({cert:'需船员适任证书'}).length,0)
  assert.equal(at({under:26})[0].label,'待核实')
  assert.equal(qualify(example,{year:1985}).label,'不符合')
})
test('同一岗位更新不重复，不合并异地同名岗位',()=>{
  assert.equal(keyOf(example),keyOf({...example,count:4,end:'2027-01-01'}))
  assert.notEqual(keyOf(example),keyOf({...example,city:'大连'}))
})
