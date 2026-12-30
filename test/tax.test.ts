import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,estimate,incomeTax,maxSocial,medicalDeduction,residentLife,residentQuake,salaryIncome,social,splitPremium} from '../src/tax.ts'
import type {TaxInput} from '../src/tax.ts'
import {examples} from './examples.ts'

test('令和8年分の給与計算表と4千円刻み',()=>{
  for(const [gross,net] of [[740999,0],[741000,1000],[2190999,1450999],[2191000,1451000],[2193000,1453000],[2196000,1456000],[2200000,1460000],[2623000,1754000],[3600000,2440000],[6600000,4840000],[8500000,6550000]] as const)
    assert.equal(salaryIncome(gross),net)
})
test('概算と介護保険の加算',()=>{
  assert.deepEqual(estimate({pay:6000000}),[60000,77000])
  assert.equal(social(6000000,true)-social(6000000,false),48600)
})
test('非課税と年少扶養',()=>{
  assert.equal(calculate({pay:1190000,insurance:0}).limit,0)
  assert.equal(calculate({pay:1860000,young:1,insurance:0}).limit,0)
  assert.equal(calculate({pay:10000000,young:1}).income,7900000)
})
test('配偶者控除の逓減と特定扶養',()=>{
  assert.equal(calculate({pay:11000000,spouse:1}).family,220000)
  assert.equal(calculate({pay:12000000,spouse:1}).family,0)
  assert.equal(calculate({pay:6000000,student:1}).family,450000)
})
test('特例控除は基礎控除の上乗せ後の金額で判定',()=>{
  assert.equal(calculate({pay:6000000,insurance:1370000}).rate,5)
  assert.equal(calculate({pay:6000000,insurance:1369000}).rate,10)
})
test('社会保険料のゼロ指定と追加控除',()=>{
  const r=calculate({pay:5000000,insurance:0,ideco:240000,life:70000,quake:25000,medical:100000})
  assert.equal(r.deductions,865000)
})

for(const {input,...expected} of examples){
  test('総務省の式による計算例 '+JSON.stringify(input),()=>{
    const {income,taxable,levy,rate,limit}=calculate(input)
    assert.deepEqual({income,taxable,levy,rate,limit},expected)
  })
}
test('上限額まで寄附すると、3つの控除の合計で自己負担が2,000円になる',()=>{
  for(const {levy,rate,limit} of examples){
    if(!limit)continue
    const burden=(donation: number)=>{
      const base=donation-2000, tax=rate/100*1.021
      return donation-base*tax-base*.1-Math.min(base*(.9-tax),levy*.2)
    }
    assert.ok(Math.abs(burden(limit)-2000)<.01)
    assert.ok(burden(limit+1000)>2500)
  }
})
test('住宅ローン控除の利用額が減らない範囲で上限を求める',()=>{
  // 年収800万円、社会保険料120万円。寄附前の所得税は418,500円、住宅ローン控除がなければ上限は129,766円。
  const at=(mortgage: number,extra: Partial<TaxInput>={})=>calculate({pay:8000000,insurance:1200000,mortgage,...extra})
  assert.equal(at(300000).limit,129766)
  const partial=at(500000)
  assert.deepEqual([partial.limit,partial.national,partial.local,partial.burden],[82000,402500,97500,2336])
  assert.equal(at(500000,{category:'new'}).limit,82000)
  assert.equal(at(600000).limit,0)
  assert.equal(at(600000,{category:'special'}).local,136500)
  assert.equal(at(600000,{oneStop:true}).limit,129766)
  assert.equal(at(600000,{oneStop:true}).burden,2000)
  // 入居1年目と医療費控除は確定申告が必要なため、ワンストップ特例を選んでも結果は同じ。
  assert.equal(at(500000,{oneStop:true,category:'new'}).limit,at(500000,{category:'new'}).limit)
  assert.equal(at(500000,{oneStop:true,medical:120000}).limit,at(500000,{medical:120000}).limit)
  assert.equal(calculate({pay:1000000,mortgage:50000}).limit,0)
})
test('所得税の全区分と住民税特例控除の各税率',()=>{
  for(const [x,tax] of [[1950000,97500],[3300000,232500],[6950000,962500],[9000000,1434000],[18000000,4404000],[19000000,4804000]] as const)assert.equal(incomeTax(x),tax)
  for(const [pay,rate] of [[1500000,0],[3000000,5],[6000000,10],[8000000,20],[12000000,23],[15000000,33],[21000000,40]] as const)assert.equal(calculate({pay,insurance:pay===21000000?0:undefined}).rate,rate)
})
test('70歳以上の配偶者の各所得区分',()=>{
  for(const [pay,family] of [[9000000,380000],[11200000,260000],[11800000,130000],[12200000,0]] as const)assert.equal(calculate({pay,spouse:2}).family,family)
})

test('源泉徴収票の下段と内書きを転記し、掛金を一度だけ控除',()=>{
  const insurance=splitPremium(1020000,120000,true)
  assert.equal(insurance,900000)
  const result=calculate({pay:6000000,insurance,ideco:120000})
  assert.equal(result.deductions,1450000)
  assert.equal(result.limit,calculate({pay:6000000,insurance:1020000}).limit)
  assert.equal(splitPremium(900000,120000,false),900000)
  assert.equal(splitPremium(undefined,120000,true),undefined)
  assert.equal(splitPremium(100000,120000,true),null)
  assert.equal(splitPremium(0,0,true),0)
})

test('住民税の生命保険料控除は7万円まで自動適用',()=>{
  const trial=(life: number)=>calculate({pay:6000000,insurance:900000,life})
  const capped=trial(70000)
  assert.equal(capped.deductions,1400000)
  assert.equal(trial(69999).deductions,1399999)
  for(const amount of [70001,75000,120000])assert.deepEqual(trial(amount),capped)
})

test('住民税の生命保険料控除を新旧・介護・年金の内訳から計算',()=>{
  assert.equal(residentLife({}),0)
  assert.equal(residentLife({newLife:24000,careLife:32000}),40000)
  assert.equal(residentLife({newLife:35000,careLife:80000}),50750)
  assert.equal(residentLife({oldLife:75000,newLife:45000}),35000)
  assert.equal(residentLife({oldPension:30000,newPension:25000}),28000)
  assert.equal(residentLife({newLife:65000,oldPension:80000,careLife:95000}),70000)
  assert.equal(residentLife({newLife:12001}),12001)
  assert.equal(residentQuake(10000),5000)
  assert.equal(residentQuake(50000),25000)
})

test('医療費控除を支払額から計算',()=>{
  assert.equal(medicalDeduction(300000,50000,5000000),150000)
  assert.equal(medicalDeduction(80000,0,1500000),5000)
  assert.equal(medicalDeduction(90000,0,5000000),0)
  assert.equal(medicalDeduction(5000000,0,5000000),2000000)
})

test('対象の控除をどう組み合わせても、ざっくり計算の下限を下回らない',()=>{
  for(let pay=500000;pay<=20000000;pay+=125000)for(const family of [{},{young:1},{spouse:1,student:1},{parent:2}]){
    const [low,high]=estimate({pay,...family})
    assert.ok(low<=high)
    for(const insurance of [social(pay,false),social(pay,true),maxSocial(pay)])
      for(const ideco of [0,120000,276000])for(const [life,quake] of [[0,0],[28000,10000],[70000,25000]] as const)
        assert.ok(calculate({pay,...family,insurance,ideco,life,quake}).limit>=low)
  }
})
