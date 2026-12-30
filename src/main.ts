import '@fontsource/ibm-plex-sans-jp/400.css'
import '@fontsource/ibm-plex-sans-jp/600.css'
import {el,find,inputEl,labelOf,labelText,lineOf,selectEl} from './dom.ts'
import {setupGuide} from './guide.ts'
import {calculate,estimate,LIFE_CAP,medicalDeduction,residentLife,residentQuake,social,splitPremium} from './tax.ts'
import type {FamilyKey,HousingCategory,TaxInput,TaxResult} from './tax.ts'

type Text = readonly [name: string, hint: string]
type NumberField = readonly [name: string, hint: string, max: number]

const fmt = (n: number) => n.toLocaleString('ja-JP',{maximumFractionDigits:4})
const yen = (n: number) => fmt(n)+'円'
const keys = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as K[]

const families: Record<FamilyKey, string> = {young:'15歳以下',teen:'16〜18歳',student:'19〜22歳',adult:'23〜69歳',senior:'70歳以上（同居老親等を除く）',parent:'同居老親等（70歳以上）'}
const fields = {
  insurance:['社会保険料等の金額','下段の合計額・空欄なら自動計算',20000000],
  ideco:['うちiDeCoなど','上段の「内」・空欄なら0円',20000000],
  medical:['医療費','1〜12月に支払った額',99999999],
  covered:['うち戻ってきた額','高額療養費や保険金など',99999999],
} satisfies Record<string, NumberField>
const premiums = {
  newLife:['新生命保険料の金額',''],
  oldLife:['旧生命保険料の金額',''],
  careLife:['介護医療保険料の金額',''],
  newPension:['新個人年金保険料の金額',''],
  oldPension:['旧個人年金保険料の金額',''],
  quakeSlip:['地震保険料の控除額','「摘要」の上の段'],
} satisfies Record<string, Text>
const directFields = {
  life:['生命保険料控除','住民税の控除額・最大7万円',Number.MAX_SAFE_INTEGER],
  quake:['地震保険料控除','住民税の控除額・最大2.5万円',25000],
} satisfies Record<string, NumberField>

// 源泉徴収票の有無で変わる欄名と補足。給与明細の社会保険料には掛金が含まれない。
const slipLabels: Record<string, {yes: Text, no: Text}> = {
  insurance:{yes:[fields.insurance[0],fields.insurance[1]],no:['社会保険料','給与・賞与明細の年間合計・空欄なら自動計算']},
  ideco:{yes:[fields.ideco[0],fields.ideco[1]],no:['iDeCoなど','1〜12月に払った掛金・空欄なら0円']},
  quakeSlip:{yes:premiums.quakeSlip,no:['地震保険料','控除証明書の金額・5万円まで']},
}
const premiumNotes = {
  yes:'「摘要」のすぐ下にある「生命保険料の金額の内訳」から、金額のある欄だけ入力してください。',
  no:'保険会社から届く控除証明書を見て、同じ区分の保険料を合計して入力してください。',
}

let detailed=false
let snapshot={amount:'',info:''}
const hasSlip=()=>selectEl('slip').value==='yes'

function addFamilyCounters(){
  for(const id of keys(families)){
    const label=families[id]
    el('counts').insertAdjacentHTML('beforeend',`<div class="line"><span>${label}</span><div class="counter"><button aria-label="${label}を減らす" disabled>−</button><span id="${id}">0</span><button aria-label="${label}を増やす">＋</button></div></div>`)
    const count=el(id)
    const minus=count.previousElementSibling as HTMLButtonElement
    const plus=count.nextElementSibling as HTMLButtonElement
    const change=(delta: number)=>{
      const n=Number(count.textContent)+delta
      count.textContent=String(n)
      minus.disabled=n===0
      plus.disabled=n===20
      render()
    }
    minus.onclick=()=>change(-1)
    plus.onclick=()=>change(1)
  }
}

function addField(container: string, id: string, [label,hint]: Text | NumberField){
  el(container).insertAdjacentHTML('beforeend',`<div class="line"><label for="${id}">${label}<small>${hint}</small></label><div class="money"><input id="${id}" inputmode="numeric" placeholder="0">円</div></div>`)
}

function addFields(){
  addField('amounts','insurance',fields.insurance)
  addField('amounts','ideco',fields.ideco)
  el('amounts').insertAdjacentHTML('beforeend',`
    <label class="care" id="careRow"><input type="checkbox" id="care">40〜64歳（介護保険料を含む）</label>
    <div id="includedRow" hidden>
      <label class="care"><input type="checkbox" id="included" checked>下段の合計額にiDeCoなどが含まれている</label>
      <small id="premiumResult" role="status"></small>
    </div>`)
  addField('medicalFields','medical',fields.medical)
  addField('medicalFields','covered',fields.covered)
  lineOf('covered').id='coveredRow'
  for(const id of keys(premiums))addField('premiumFields',id,premiums[id])
  for(const id of keys(directFields))addField('directFields',id,directFields[id])
  const hint=find(lineOf('life'),'small')
  hint.id='lifeHint'
  hint.setAttribute('role','status')
  el('life').setAttribute('aria-describedby',hint.id)
}

function relabel(){
  const state=hasSlip()?'yes':'no'
  for(const [id,labels] of Object.entries(slipLabels)){
    const [name,hint]=labels[state]
    const line=lineOf(id)
    const text=labelOf(id).firstChild
    if(text)text.textContent=name
    find(line,'small').textContent=hint
    find(line,'.info').setAttribute('aria-label',name+'の入力方法')
  }
  el('premiumNote').textContent=premiumNotes[state]
}

const normalize=(s: string)=>s.normalize('NFKC').trim().replace(/^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/,s=>s.replaceAll(',',''))
class InputError extends Error {}

function read(id: string, max: number, man=false): number {
  const input=inputEl(id), str=normalize(input.value)
  const n=Number(str)
  const valid=(!str && id!=='pay') || ((man?/^\d+(\.\d{1,4})?$/:/^\d+$/).test(str) && n<=max)
  input.setAttribute('aria-invalid',String(!valid))
  if(!valid) throw new InputError(labelText(labelOf(id))+'は0〜'+fmt(max)+(man?'万円':'円')+'で入力してください。')
  return man?Math.round(n*10000):n
}
const readPay=()=>read('pay',detailed?20000000:2000,!detailed)

function mode(detail: boolean){
  if(detail===detailed) return
  try{
    const pay=readPay()
    inputEl('pay').value=fmt(detail?pay:pay/10000)
  } catch { el('pay').focus(); return }
  detailed=detail
  el('unit').textContent=detail?'円':'万円'
  el('pay').inputMode=detail?'numeric':'decimal'
  el('exact').setAttribute('aria-expanded',String(detail))
  el('exact').textContent=detail?'ざっくり計算に戻る':'詳しく計算する'
  el('more').hidden=!detail
  el('slider').hidden=detail
  render()
}

function readPolicies(data: TaxInput, direct: boolean){
  if(direct){
    data.life=Math.min(LIFE_CAP,read('life',directFields.life[2]))
    data.quake=read('quake',directFields.quake[2])
  }else{
    const premium=(id: keyof typeof premiums)=>read(id,id==='quakeSlip'?50000:99999999)
    data.life=residentLife({newLife:premium('newLife'),oldLife:premium('oldLife'),careLife:premium('careLife'),newPension:premium('newPension'),oldPension:premium('oldPension')})
    data.quake=residentQuake(premium('quakeSlip'))
  }
  if(data.life||data.quake){
    el('policySummary').textContent='住民税控除 '+yen(data.life+data.quake)
    el('policyResult').textContent='住民税の控除額　生命保険 '+yen(data.life)+' ／ 地震保険 '+yen(data.quake)
  }
}

function readMedical(data: TaxInput, paid: number, covered: number){
  data.medical=medicalDeduction(paid,covered,calculate(data).income)
  el('coveredRow').hidden=!paid
  el('medicalInfo').textContent=paid?yen(data.medical):'なし'
}

function readPremium(data: TaxInput, total: number | undefined, ideco: number){
  const estimated=total===undefined
  el('careRow').hidden=!estimated
  el('includedRow').hidden=!hasSlip()||estimated||!ideco
  el('premiumResult').textContent=''
  const premium=splitPremium(total,ideco,hasSlip()&&inputEl('included').checked)
  if(premium===null){
    el('ideco').setAttribute('aria-invalid','true')
    el('premiumResult').textContent='上段の「内」が下段の合計額を超えています。'
    throw new InputError('社会保険料等の金額と内書きを確認してください。')
  }
  data.insurance=premium
  if(premium!==undefined&&!el('includedRow').hidden)el('premiumResult').textContent='社会保険料 '+yen(premium)+' ／ 掛金 '+yen(ideco)
}

function readHousing(data: TaxInput){
  const mortgage=data.mortgage=read('mortgage',20000000)
  data.category=selectEl('category').value as HousingCategory
  const canChoose=mortgage>0 && data.category!=='new' && !data.medical
  el('housingOptions').hidden=!mortgage
  el('filingRow').hidden=!canChoose
  el('filingHint').textContent=canChoose
    ? 'ワンストップ特例は確定申告などが不要で寄附先が5自治体以内の場合に選べます。'
    : '確定申告として計算します。'
  data.oneStop=canChoose && selectEl('filing').value==='one'
  if(mortgage)data.nationalInsurance=read('nationalInsurance',170000)
  el('housingInfo').textContent=mortgage?yen(mortgage):'なし'
}

function readDetails(data: TaxInput, direct: boolean){
  const insurance=read('insurance',fields.insurance[2])
  const ideco=data.ideco=read('ideco',fields.ideco[2])
  const paid=read('medical',fields.medical[2])
  const covered=read('covered',fields.covered[2])
  readPolicies(data,direct)
  readMedical(data,paid,covered)
  readPremium(data,inputEl('insurance').value.trim()?insurance:undefined,ideco)
  readHousing(data)
  inputEl('care').disabled=data.insurance!==undefined
  data.care=inputEl('care').checked
  inputEl('insurance').placeholder=fmt(social(data.pay,data.care))
}

function subtitle(data: TaxInput, result: TaxResult, limit: number): string {
  const burden=result.burden??0
  if(data.mortgage && burden>2000)return 'この額を寄附した場合の自己負担 約'+yen(burden)
  if(data.mortgage && result.limit)return '住宅ローン控除反映後・自己負担 約'+yen(burden)
  if(!limit)return '控除を見込める寄附額はありません'
  if(!detailed)return '医療費控除・住宅ローン控除がない場合'
  return data.insurance===undefined?'自己負担2,000円・社会保険料は推定':'自己負担2,000円'
}

function showResult(data: TaxInput, people: number){
  const result=calculate(data)
  const [low,high]=detailed?[result.limit,result.limit]:estimate(data)
  const amount=low===high?fmt(low):fmt(low)+'〜'+fmt(high)
  el('value').innerHTML=amount+'<span>円</span>'
  el('subtitle').textContent=subtitle(data,result,high)
  el('note').textContent=detailed?
    (data.insurance===undefined?'社会保険料は年'+yen(result.premium)+'と推定しています。':'入力した社会保険料を使っています。')+' 税額控除や申告方法により実際の負担は変わります。':
    '下の金額は、社会保険料が高く、iDeCo・生命保険・地震保険の控除も上限まで受ける場合です。上の金額は、これらの控除がなく、社会保険料が標準的な場合です。'
  el('breakdown').textContent=detailed?'計算の内訳':'年収'+yen(data.pay)+'での内訳（介護保険・生命保険・地震保険なし）'
  const labels: Partial<Record<keyof TaxResult, string>>={income:'給与所得',premium:'社会保険料',family:'配偶者・扶養控除',deductions:'所得控除合計（基礎控除含む）',taxable:'住民税の課税総所得金額',adjustment:'調整控除',levy:'調整控除後の所得割額',rate:'特例控除に使う所得税率',limit:'計算上の上限'}
  if(data.mortgage)Object.assign(labels,{standard:'住宅ローン控除反映前の上限',national:'住宅ローン控除（所得税）',local:'住宅ローン控除（住民税）',burden:'上限寄附時の自己負担（概算）'})
  el('rows').innerHTML=keys(labels as Record<keyof TaxResult, string>).map(key=>{
    const value=result[key]??0
    return '<dt>'+labels[key]+'</dt><dd>'+(key==='rate'?value+'％':yen(value))+'</dd>'
  }).join('')
  snapshot={amount:amount+'円',info:[detailed?'詳細':'概算','年収 '+yen(data.pay),data.spouse?'配偶者控除を選択':'配偶者控除なし','扶養 '+people+'人','所得控除計 '+yen(result.deductions),...(data.mortgage?['住宅控除 '+yen(data.mortgage),data.oneStop?'ワンストップ':'確定申告']:[])].join(' ／ ')}
}

function render(){
  const direct=inputEl('direct').checked
  el('directFields').hidden=!direct
  el('premiums').hidden=direct
  el('policySummary').textContent='なし'
  el('policyResult').textContent=''
  el('lifeHint').textContent=Number(normalize(inputEl('life').value))>LIFE_CAP
    ? '上限の7万円で計算中。源泉徴収票の金額は所得税用です。'
    : directFields.life[1]
  const data: TaxInput={pay:0,spouse:Number(selectEl('spouse').value)}
  let people=0
  for(const id of keys(families)){
    const count=Number(el(id).textContent)
    data[id]=count
    people+=count
  }
  el('people').textContent=people?people+'人':'なし'
  el('familyInfo').textContent=[data.spouse?'配偶者あり':'',people?'扶養'+people+'人':''].filter(Boolean).join('・')||'なし'
  try{
    data.pay=readPay()
    inputEl('scale').value=String(data.pay/10000)
    if(detailed)readDetails(data,direct)
    showResult(data,people)
    el('below').hidden=false
  }catch(error){
    el('policySummary').textContent='—'
    el('value').textContent='—'
    el('subtitle').textContent=error instanceof Error?error.message:''
    el('below').hidden=true
    if(!(error instanceof InputError)) throw error
  }
}

addFamilyCounters()
addFields()
setupGuide(()=>detailed,hasSlip)

el('exact').onclick=()=>mode(!detailed)
el('reset').onclick=()=>location.reload()
el('scale').oninput=()=>{inputEl('pay').value=inputEl('scale').value}
el('inputs').oninput=render
el('slip').onchange=relabel
for(const input of document.querySelectorAll<HTMLInputElement>('.money input')){
  input.onfocus=()=>{input.value=normalize(input.value);input.select()}
  input.onblur=()=>{if(input.value && input.getAttribute('aria-invalid')==='false') input.value=fmt(Number(normalize(input.value)))}
}
el('save').onclick=()=>{
  el('old').textContent=snapshot.amount
  el('oldInfo').textContent=snapshot.info
  el('compare').hidden=el('clear').hidden=false
  el('save').textContent='比較元を更新'
}
el('clear').onclick=()=>{
  el('compare').hidden=el('clear').hidden=true
  el('save').textContent='比較用に残す'
}
relabel()
render()
