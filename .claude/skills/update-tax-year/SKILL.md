---
name: update-tax-year
description: ふるさと納税計算サイト（furusato.data-fp.jp）を新しい年分に更新する手順。「来年分に更新して」「2027年版にして」「税制改正を反映して」「保険料率が変わった」など、年分の切り替えや税率・控除額・保険料率の見直しを頼まれたときに使う。
---

# 年分の更新

寄附した年をN年とすると、使う値は次の3種類です。年を取り違えやすいので、作業前に対応を書き出してください。

| 使う値 | 年分 | 2026年に寄附する場合 |
|---|---|---|
| 給与所得控除、所得税の基礎控除、所得税率 | N年分 | 令和8年分 |
| 住民税の控除、所得割の税率 | N＋1年度 | 令和9年度 |
| 社会保険料率 | N年度（1〜3月は前年度） | 令和8年度を通年で使用 |

## 更新する時期

- **1月**：1月1日からの寄附は新しい年分になります。確定している改正を反映し、表示を切り替えます。保険料率が未公表なら前年度の値を使い、その旨を `index.html` に書きます。
- **4月**：新年度の保険料率と、成立した税制改正を反映します。
- **10〜11月**：駆け込みの寄附が増える前に、下の確認先をもう一度すべて開きます。年の途中で改正されることがあります。

## 手順

1. 下の「確認する値」を、一次資料を開いて1行ずつ確認します。記憶や検索結果の要約だけで決めません。変わらなかった値も、確認したことを報告に残します。
2. `scripts/derive_examples.py` の値を更新して実行します。`src/tax.ts` を見ずに、一次資料から直接書き換えます。写すと、同じ間違いがテストをすり抜けます。
3. 出力を `test/examples.ts` に反映します。住宅ローン控除の値は `test/tax.test.ts` に反映します。この時点でテストが失敗することを確かめます。
4. `src/tax.ts` を更新し、`npm run check && npm test` を通します。
5. 画面の文言を更新します。次のコマンドで候補を出します。
   `grep -nE '20[0-9]{2}年|令和|[0-9.]+(万|％)' index.html src/guide.ts src/main.ts`
6. 国税庁の「給与所得の源泉徴収票」の様式が変わっていたら、`index.html` の見本と `src/guide.ts` の枠の座標を直します。
7. `npm run dev` で、ざっくり計算、詳細計算、ⓘの案内、スマートフォンの幅を確認します。
8. 変更点と上限額の前年との差を利用者に見せ、了承を得てから `npm run deploy` を実行します。

## 確認する値

| 値 | 場所（`src/tax.ts`） | 確認先 |
|---|---|---|
| 給与所得控除と4千円刻みの表 | `salaryIncome` | [国税庁 No.1410](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm) |
| 所得税の基礎控除 | `calculate` の `basic` | [国税庁 No.1199](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1199.htm) |
| 所得税の速算表 | `incomeTax`、`calculate` の `rate` | [国税庁 No.2260](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2260.htm) |
| 所得金額調整控除 | `calculate` の `adjusted` | [国税庁 No.1411](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1411.htm) |
| 特例控除の式と上限、所得税への付加税（1.021） | `calculate` の `factor` と `limit`、`housingLimit` | [総務省 ふるさと納税のしくみ](https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html) |
| 住民税の基礎控除、扶養控除、人的控除差、非課税の基準 | `calculate` の `family`、`gap`、`exempt`、`deductions` | 自治体の「個人住民税の改正」（例：[富士市](https://www.city.fuji.shizuoka.jp/1010300000/p007656.html)） |
| 扶養と配偶者の所得要件（62万円、給与136万円） | `index.html`、`src/guide.ts` | 国税庁 No.1180、No.1191 |
| 住民税の生命保険料控除と地震保険料控除 | `LIFE_CAP`、`residentLife`、`residentQuake` | [市川市](https://www.city.ichikawa.lg.jp/page/3902.html) |
| 住宅ローン控除の住民税分の上限と入居年の区分 | `housingLimit`、`index.html` の `category` | [札幌市 市税のあらまし（PDF）](https://www.city.sapporo.jp/documents/53737/02_2shou_aramashi.pdf) |
| 医療費控除 | `medicalDeduction` | [国税庁 No.1120](https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1120.htm) |
| 健康保険、介護保険、子ども・子育て支援金の料率 | `social`、`maxSocial` | [協会けんぽ 保険料率](https://www.kyoukaikenpo.or.jp/about/business/insurance_rate/)（東京支部） |
| 厚生年金の標準報酬月額と標準賞与額の上限 | `social`、`maxSocial` | [厚生労働省](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000147284_00024.html) |
| 雇用保険料率（一般の事業と、最も高い業種） | `social`、`maxSocial` | 厚生労働省「雇用保険料率のご案内」 |
| iDeCoの上限（企業年金のない会社員が、その年に引き落とされる額） | `IDECO_CAP`、`index.html` | [厚生労働省](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/nenkin/nenkin/kyoshutsu/2025kaisei.html) |
| 所得割が標準税率より低い市区町村 | `index.html` の名古屋市の注意書き | [総務省 地方税に関する参考計数資料](https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/czei_shiryo_ichiran.html)の「市町村民税所得割」の表 |

`index.html` の出典3件のうち、協会けんぽのPDFは年度ごとにURLが変わります。

## 決まっている改正

2026年12月に確認した内容です。更新するときに一次資料で確かめ、反映した行は消し、新しく決まった改正を足します。

- **2027年分（令和9年分）**
  - 特例控除の上限が、「所得割額の2割」と「193万円」（道府県民税77万2,000円、市町村民税115万8,000円）の低いほうになります。年収2,000万円以下では193万円に届かないため、計算式は変わりません（[令和8年度税制改正の大綱](https://www.soumu.go.jp/main_content/001048724.pdf)）。
  - 防衛特別所得税1％が加わり、復興特別所得税が2.1％から1.1％に下がります。合計は2.1％のままなので、`1.021` は変わりません。合計が変わる年は、`1.021`、`1021`、`.01021` をすべて直します。
  - 企業年金のない会社員のiDeCoの上限は、2026年12月分（2027年1月引落分）から月6万2,000円です。年74万4,000円になり、ざっくり計算の下限が大きく下がります。
  - 厚生年金の標準報酬月額の上限は、9月から68万円です。2028年9月に71万円、2029年9月に75万円になります。
  - 給与所得控除と所得税の基礎控除は、2026年分と同じ特例が続きます。
- **2028年分（令和10年分）**
  - 給与所得控除の最低保障額と所得税の基礎控除の特例が終わる予定です。`salaryIncome` と `basic` を作り直します。

## 変えてはいけない考え方

- ざっくり計算では、入力された年収を動かしません。下限は、社会保険料・iDeCo・生命保険・地震保険を最大まで積んだ金額です。医療費控除と住宅ローン控除は含めず、画面にそう書きます。
- 詳細計算の結果が、ざっくり計算の下限を下回らないようにします。テスト「対象の控除をどう組み合わせても…」を消したり緩めたりしません。
- 利用者に引き算をさせません。書類の数字をそのまま入力すれば計算できるようにします。
- 全員に関係しない質問は増やしません。該当者が少ない条件は、折りたたみか注意書きにします。
- 画面の但し書きと出典は増やしません。
- テストや見本に、実在の人の源泉徴収票の数字を使いません。
