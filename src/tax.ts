// 令和8年分の給与、令和9年度の住民税。金額は円。
export function salaryIncome(pay: number): number {
  if (pay < 741000) return 0
  if (pay < 2191000) return pay - 740000
  if (pay < 2193000) return 1451000
  if (pay < 2196000) return 1453000
  if (pay < 2200000) return 1456000
  const units = Math.floor(pay / 4000)
  if (pay < 3600000) return units * 2800 - 80000
  if (pay < 6600000) return units * 3200 - 440000
  if (pay < 8500000) return Math.floor(pay * 9 / 10) - 1100000
  return pay - 1950000
}

// 東京・一般事業、賞与なしの近似。年度の料率を年間に適用。
export function social(pay: number, care: boolean): number {
  const pension = Math.min(pay, 650000 * 12) * 0.0915
  const health = Math.min(pay, 1390000 * 12) * (0.04925 + 0.00115 + (care ? 0.0081 : 0))
  return Math.round(pension + health + pay * 0.005)
}

// ざっくり計算の下限に使う社会保険料。賞与にもかかる場合の上限額まで、法定上限などの高い料率で見積もる。
export function maxSocial(pay: number): number {
  const pension = Math.min(pay, 650000 * 12 + 1500000 * 3) * 0.0915
  const health = Math.min(pay, 1390000 * 12 + 5730000) * (0.065 + 0.00115 + 0.0081)
  return Math.round(pension + health + pay * 0.006)
}

export const LIFE_CAP=70000
// 企業年金のない会社員が2026年中に払える上限。月23,000円×12か月。
export const IDECO_CAP=276000

export type HousingCategory = 'normal' | 'special' | 'new'
export type FamilyKey = 'young' | 'teen' | 'student' | 'adult' | 'senior' | 'parent'

/** 金額は円、扶養親族は人数。insurance を省くと年収から推定する。 */
export interface TaxInput extends Partial<Record<FamilyKey, number>> {
  pay: number
  care?: boolean
  insurance?: number
  /** 0: なし、1: 70歳未満、2: 70歳以上 */
  spouse?: number
  ideco?: number
  medical?: number
  life?: number
  quake?: number
  mortgage?: number
  category?: HousingCategory
  oneStop?: boolean
  nationalInsurance?: number
}

export interface HousingResult {
  /** 住宅ローン控除を反映する前の上限 */
  standard: number
  limit: number
  national: number
  local: number
  burden: number
}

export interface TaxResult extends Partial<Omit<HousingResult, 'limit'>> {
  pay: number
  income: number
  premium: number
  family: number
  deductions: number
  taxable: number
  adjustment: number
  levy: number
  rate: number
  limit: number
}

type ByTier = readonly [number, number, number, number]

export function calculate({pay, care=false, insurance, spouse=0, young=0, teen=0,
  student=0, adult=0, senior=0, parent=0, ideco=0, medical=0, life=0, quake=0, mortgage=0, category='normal', oneStop=false, nationalInsurance=0}: TaxInput): TaxResult {
  const adjusted = young + teen + student > 0 ? Math.ceil(Math.max(0, Math.min(pay, 10000000)-8500000)/10) : 0
  const income = salaryIncome(pay) - adjusted
  const premium = insurance ?? social(pay, care)
  const tier = income <= 9000000 ? 0 : income <= 9500000 ? 1 : income <= 10000000 ? 2 : 3
  const partner: ByTier = spouse === 2 ? [38,26,13,0] : [33,22,11,0]
  const partnerGap: ByTier = spouse === 2 ? [10,6,3,0] : [5,4,2,0]
  const family = ((spouse ? partner[tier] : 0) + (teen+adult)*33 + student*45 + senior*38 + parent*45)*10000
  const gap = (5 + (spouse ? partnerGap[tier] : 0) + (teen+adult)*5 + student*18 + senior*10 + parent*13)*10000
  const people = young+teen+student+adult+senior+parent+Number(!!spouse)
  const exempt = income <= (people ? 350000*(1+people)+420000 : 450000)
  const deductions = 430000 + premium + family + ideco + medical + Math.min(life,LIFE_CAP) + quake
  const taxable = Math.max(0, Math.floor((income-deductions)/1000)*1000)
  const adjustment = exempt ? 0 : (taxable <= 2000000 ? Math.min(gap,taxable) : Math.max(50000,gap-(taxable-2000000))) / 20
  const levy = exempt ? 0 : taxable/10 - adjustment
  // 特例控除の率判定だけに基礎控除の上乗せを反映。調整控除とは別。
  const basic = income <= 4890000 ? 1040000 : income <= 6550000 ? 670000 : 620000
  const base = taxable - gap - (basic - 480000)
  const rate = base < 0 ? 0 : base <= 1950000 ? 5 : base <= 3300000 ? 10 :
    base <= 6950000 ? 20 : base <= 9000000 ? 23 : base <= 18000000 ? 33 : 40
  const factor = 90000 - rate * 1021
  const limit = levy ? 2000 + Math.floor(levy * 20000 / factor) : 0
  const result: TaxResult={pay,income,premium,family,deductions,taxable,adjustment,levy,rate,limit}
  if(!mortgage)return result
  const net=income-premium-ideco-medical-nationalInsurance-basic-family-(gap-50000)
  const adjustedLimit=housingLimit({net,basic,levy,limit,rate,mortgage,category,
    oneStop:oneStop && category!=='new' && !medical})
  return {...result,...adjustedLimit}
}

// ざっくり計算の幅。年収は入力どおりとし、下限は社会保険料・iDeCo・生命保険・地震保険を最大まで積む。
// 医療費控除と住宅ローン控除は、含めると下限がほぼ0円になるため対象外とし、画面に明記する。
export function estimate(input: TaxInput): [low: number, high: number] {
  const low = calculate({...input,insurance:maxSocial(input.pay),ideco:IDECO_CAP,life:LIFE_CAP,quake:25000})
  const high = calculate({...input,care:false,life:0,quake:0})
  return [Math.floor(low.limit/1000)*1000, Math.floor(high.limit/1000)*1000]
}

// 所得税の速算表。入力は千円未満切り捨て後。
export function incomeTax(x: number): number {
  if(x<=1950000)return x*.05
  if(x<=3300000)return x*.1-97500
  if(x<=6950000)return x*.2-427500
  if(x<=9000000)return x*.23-636000
  if(x<=18000000)return x*.33-1536000
  return x*.4-2796000
}

interface HousingInput {
  net: number
  basic: number
  levy: number
  limit: number
  rate: number
  mortgage: number
  category: HousingCategory
  oneStop: boolean
}

function housingLimit({net,basic,levy,limit,rate,mortgage,category,oneStop}: HousingInput): HousingResult {
  function taxes(deduction: number){
    const taxable=Math.max(0,Math.floor((net-deduction)/1000)*1000)
    const tax=Math.round(incomeTax(taxable))
    const national=Math.min(mortgage,tax)
    const base=taxable && category!=='new' ? taxable+basic-480000 : taxable
    const cap=category==='special'?Math.min(136500,base*7/100):Math.min(97500,base*5/100)
    const local=Math.min(mortgage-national,cap,levy)
    return {national,local,used:national+local,after:tax-national}
  }
  const before=taxes(0)
  const fraction=oneStop?1:1-rate*.01021
  // 寄附で住宅控除の利用額が減らず、住民税の控除枠にも収まる金額を探す。
  let lo=0,hi=Math.max(0,limit-2000)
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2)
    const next=oneStop?before:taxes(mid)
    if(next.used>=before.used && mid*fraction<=levy-next.local)lo=mid
    else hi=mid-1
  }
  const after=oneStop?before:taxes(lo)
  const savings=(before.after-after.after)*1.021+lo*fraction+after.local-before.local
  return {standard:limit,limit:lo?lo+2000:0,national:after.national,local:after.local,
    burden:lo?Math.round(lo+2000-savings):0}
}

// 医療費の支払額と補てん額から控除額を求める。
export function medicalDeduction(paid: number, covered: number, income: number): number {
  const threshold=Math.min(100000,Math.floor(income*5/100))
  return Math.min(2000000,Math.max(0,paid-covered-threshold))
}

// 下段に含まれる掛金だけを分離する。自動推定の保険料には掛金が含まれない。
export function splitPremium(total: number | undefined, contribution: number, included: boolean): number | null | undefined {
  if(total===undefined||!included)return total
  return contribution>total?null:total-contribution
}

// 源泉徴収票「生命保険料の金額の内訳」から住民税の控除額を求める。
export type LifePremiums = Partial<Record<'newLife' | 'oldLife' | 'careLife' | 'newPension' | 'oldPension', number>>

export function residentLife({newLife=0,oldLife=0,careLife=0,newPension=0,oldPension=0}: LifePremiums): number {
  const modern=(n: number)=>Math.ceil(Math.min(n,n/2+6000,n/4+14000,28000))
  const legacy=(n: number)=>Math.ceil(Math.min(n,n/2+7500,n/4+17500,35000))
  function combined(current: number, old: number){
    const previous=legacy(old)
    return Math.max(previous,Math.min(28000,modern(current)+previous))
  }
  return Math.min(LIFE_CAP,combined(newLife,oldLife)+modern(careLife)+combined(newPension,oldPension))
}

// 旧長期損害保険料がない場合
export const residentQuake=(n: number)=>Math.min(25000,Math.ceil(n/2))
