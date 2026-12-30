import type {TaxInput} from '../src/tax.ts'

export interface Example {
  input: TaxInput
  income: number
  taxable: number
  levy: number
  rate: number
  limit: number
}

const example = (pay: number, insurance: number, extra: Partial<TaxInput>,
  income: number, taxable: number, levy: number, rate: number, limit: number): Example =>
  ({input:{pay,insurance,...extra},income,taxable,levy,rate,limit})

// 総務省「ふるさと納税のしくみ」の式から求めた計算例。税率の区分と扶養の種類をひと通り含む。
// https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html
//
// 期待値は .claude/skills/update-tax-year/scripts/derive_examples.py で計算する。src/tax.ts は使わない。
//
// 例: 年収400万円、社会保険料60万円
//   給与所得 2,760,000 − 社会保険料 600,000 − 基礎控除 430,000 ＝ 課税所得 1,730,000
//   所得割額 1,730,000 × 10％ − 調整控除 2,500 ＝ 170,500
//   特例分の割合 100％ − 10％ − 5％ × 1.021 ＝ 84.895％
//   上限 170,500 × 20％ ÷ 84.895％ ＋ 2,000 ＝ 42,167円
//
// 列: 年収、社会保険料、追加の条件、給与所得、課税所得、所得割額、所得税率、上限
export const examples: Example[] = [
  example( 1100000, 100000,{}, 360000,       0,      0, 0,     0),
  example( 2000000, 300000,{},1260000,  530000,  50500, 0, 13222),
  example( 4000000, 600000,{},2760000, 1730000, 170500, 5, 42167),
  example( 5000000, 750000,{},3560000, 2380000, 235500, 5, 57480),
  example( 6500000, 950000,{},4760000, 3380000, 335500,10, 86095),
  example( 7500000,1100000,{},5650000, 4120000, 409500,20,119706),
  example( 9000000,1250000,{},7050000, 5370000, 534500,20,155636),
  example(12000000,1500000,{},10050000,8120000, 809500,23,245396),
  example(16000000,1700000,{},14050000,11920000,1189500,33,424505),
  example(20000000,1800000,{},18050000,15820000,1579500,33,563031),
  example( 7000000,1000000,{young:1},  5200000,3770000,374500,20,109645),
  example( 7000000,1000000,{spouse:1}, 5200000,3440000,341500,10, 87599),
  example( 7000000,1000000,{teen:1},   5200000,3440000,341500,10, 87599),
  example( 7000000,1000000,{student:1},5200000,3320000,329500,10, 84591),
  example( 7000000,1000000,{adult:1},  5200000,3440000,341500,10, 87599),
  example( 7000000,1000000,{senior:1}, 5200000,3390000,336500,10, 86346),
  example( 7000000,1000000,{parent:1}, 5200000,3320000,329500,10, 84591),
  example( 7000000,1000000,{spouse:1,teen:1,student:1},5200000,2660000,263500,10,68048),
  example( 5000000, 700000,{spouse:1,student:2},3560000,1200000, 97000, 5, 24851),
  example(10000000,1300000,{young:1},  7900000,6170000,614500,20,178631),
  example( 6000000, 900000,{ideco:240000}, 4360000,2790000,276500,10,71306),
  example( 6000000, 900000,{medical:150000},4360000,2880000,285500,10,73562),
]
