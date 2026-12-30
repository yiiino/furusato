import {el,labelOf,labelText} from './dom.ts'

type Rect = readonly [x: number, y: number, width: number, height: number]
type Guide = readonly [rect: Rect | null, text: string, example: string]

// 金額は説明用の架空例。座標は index.html の帳票内の x, y, 幅, 高さ。
const guides={
  pay:[[150,36,170,46],'「支払金額」を見ます。賞与を含む、税金や保険料を引く前の年収です。',''],
  spouse:[[0,82,112,80],'「（源泉）控除対象配偶者」の有無を確認します。配偶者の合計所得が62万円以下で、本人の合計所得が1,000万円以下なら、配偶者の年齢に合わせて選びます。','配偶者特別控除には対応していません。'],
  insurance:[[158,220,184,30],'「社会保険料等の金額」の下段をそのまま入力します。上段の「内」は次の欄に入力すると、自動で差し引かれます。','この例では 1,020,000円'],
  ideco:[[158,192,184,28],'「社会保険料等の金額」の上段にある「内」の金額です。下段に含まれない掛金だけを入力する場合は、入力後に「含まれている」のチェックを外します。','この例では 120,000円'],
  medical:[null,'本人と、生計が同じ家族のために1〜12月に支払った医療費の合計です。治療に使った市販薬や通院の交通費も含めます。健康診断や予防接種の費用は原則として含めません。\n10万円（総所得金額等が200万円未満の方はその5％）を引いた額が、自動で控除されます。','金額は領収書や健康保険の「医療費のお知らせ」で確認できます。'],
  covered:[null,'支払った医療費のうち、高額療養費、出産育児一時金、保険会社の入院給付金などで戻ってきた額です。まだ受け取っていなければ、見込みの額を入力します。\n戻ってきた額が、その対象になった医療費より多い場合は、対象の医療費と同じ額にします。',''],
  newLife:[[70,310,146,40],'「摘要」のすぐ下、内訳の左端にある「新生命保険料の金額」を入力してください。','この例では 24,000円'],
  oldLife:[[216,310,146,40],'「生命保険料の金額の内訳」の左から2番目です。','この例では空欄です。入力は不要です。'],
  careLife:[[362,310,146,40],'「摘要」のすぐ下、内訳の中央にある「介護医療保険料の金額」を入力してください。','この例では 32,000円'],
  newPension:[[508,310,146,40],'「生命保険料の金額の内訳」の右から2番目です。','この例では空欄です。入力は不要です。'],
  oldPension:[[654,310,146,40],'「生命保険料の金額の内訳」の右端です。','この例では空欄です。入力は不要です。'],
  quakeSlip:[[492,162,150,88],'「摘要」の上にある「地震保険料の控除額」をそのまま入力します。住民税の控除額は自動計算します。','この例では 10,000円'],
  life:[null,'源泉徴収票をお使いの場合は「住民税の控除額を直接入力する」のチェックを外してください。','「摘要」の下の内訳から自動計算できます。'],
  quake:[null,'源泉徴収票をお使いの場合は「住民税の控除額を直接入力する」のチェックを外してください。','旧長期損害保険料がある場合は住民税用の控除額を使います。'],
  mortgage:[[60,390,282,40],'摘要の下にある「住宅借入金等特別控除可能額」を見ます。年末調整で全額を控除できてこの欄が空欄の場合は、上の「住宅借入金等特別控除の額」を確認します。','この例では 200,000円'],
  nationalInsurance:[[342,162,300,88],'所得税用の「生命保険料の控除額」と「地震保険料の控除額」を合計します。','40,000 ＋ 10,000 ＝ 50,000円']
} satisfies Record<string, Guide>
type GuideId = keyof typeof guides

// 源泉徴収票が届く前の調べ方。枠の座標は給与明細の見本内の x, y, 幅, 高さ。
const certificate=(kind: string): Guide=>[null,'保険会社から10月ごろ届く「生命保険料控除証明書」で、'+kind+'の保険料を確認します。\n「申告額」のように12月までの払込見込みを含む金額があれば、そちらを使います。契約が複数ある場合は合計します。','']
const beforeSlip: Partial<Record<GuideId, Guide>>={
  pay:[[652,0,148,80],'1〜12月に支給された給与と賞与の「課税支給額」を合計します。12月の明細に年間の累計があれば、その金額を使えます。\n「課税支給額」の欄がなければ、「総支給額」から非課税の通勤手当を除きます。転職した方は前の勤務先の分も足します。\n年収が去年とほぼ同じなら、去年の源泉徴収票の「支払金額」でも見積もれます。','この例では、この月の分が 435,000円'],
  spouse:[null,'配偶者の1〜12月の収入を、給与明細などから見積もります。収入が給与だけなら、年収136万円以下が対象です。本人の合計所得が1,000万円を超える場合は選べません。','配偶者特別控除には対応していません。'],
  insurance:[[652,80,148,80],'1〜12月に支給された給与と賞与の「社会保険料計」を合計します。この欄がなければ、健康保険・介護保険・厚生年金・雇用保険を足します。子ども・子育て支援金が別の欄にある場合は、それも足します。\n自分で払った国民年金や国民健康保険も含めます。\n空欄のままなら、年収から推定した金額で計算します。','この例では、この月の分が 64,686円'],
  ideco:[[60,160,148,80],'給与天引きの場合は、明細にある掛金の1〜12月分を合計します。会社が負担した掛金は含めません。\n口座から引き落とされる場合は、「小規模企業共済等掛金払込証明書」で年間の合計を確認します。証明書がなければ、1〜12月に引き落とされた掛金を合計します。','この例では、この月の分が 10,000円'],
  newLife:certificate('「一般」の新制度'),
  oldLife:certificate('「一般」の旧制度'),
  careLife:certificate('「介護医療」'),
  newPension:certificate('「個人年金」の新制度'),
  oldPension:certificate('「個人年金」の旧制度'),
  quakeSlip:[null,'保険会社から届く「地震保険料控除証明書」で確認します。火災保険の保険料は含めません。契約が複数ある場合は合計し、5万円を超えるときは50,000と入力します。',''],
  life:[null,'控除証明書の保険料を入力する場合は「住民税の控除額を直接入力する」のチェックを外してください。',''],
  quake:[null,'控除証明書の保険料を入力する場合は「住民税の控除額を直接入力する」のチェックを外してください。','旧長期損害保険料がある場合は住民税用の控除額を使います。'],
  mortgage:[null,'年末調整で勤務先に出した「住宅借入金等特別控除申告書」の「住宅借入金等特別控除額」を入力します。\n入居1年目は年末調整では控除されません。確定申告で使う「住宅借入金等特別控除額の計算明細書」で計算します。',''],
  nationalInsurance:[null,'年末調整で勤務先に出した「給与所得者の保険料控除申告書」で、生命保険料控除と地震保険料控除の控除額を確認し、合計します。','']
}

// 給与明細の見本。3段5列。
const payslipRows: [heading: string, ...items: [name: string, amount: string][]][]=[
  ['支給',['基本給','400,000'],['残業手当','35,000'],['通勤手当（非課税）','15,000'],['総支給額','450,000'],['課税支給額','435,000']],
  ['控除',['健康保険','22,176'],['介護保険',''],['厚生年金','40,260'],['雇用保険','2,250'],['社会保険料計','64,686']],
  ['',['確定拠出年金掛金','10,000'],['所得税','9,000'],['住民税','18,000'],['控除計','101,686'],['差引支給額','348,314']]
]
function drawPayslip(svg: SVGSVGElement){
  const cells=payslipRows.flatMap(([head,...items],row)=>[
    `<text x="30" y="${row*80+45}" text-anchor="middle" font-size="14">${head}</text>`,
    ...items.map(([name,amount],i)=>`<text x="${134+i*148}" y="${row*80+24}" text-anchor="middle" font-size="14">${name}</text><text x="${198+i*148}" y="${row*80+64}" text-anchor="end" font-size="20">${amount}</text>`)
  ]).join('')
  svg.innerHTML=`<rect width="820" height="260" fill="white"/><g transform="translate(10 10)">
<path d="M0 0H800V240H0ZM0 80H800M0 160H800M60 0V240M208 0V240M356 0V240M504 0V240M652 0V240" stroke="#585b59" fill="none"/>${cells}
<rect id="payslipBox" stroke="#00613d" stroke-width="4" fill="#008d58" fill-opacity=".12" rx="2"/></g>`
}

// 見本の該当欄を囲む。スマートフォンは枠の周囲を拡大し、欄名が読める範囲を残す。
function frame(svg: Element, box: Element, [x,y,w,h]: Rect, height: number){
  for(const [attr,value] of Object.entries({x,y,width:w,height:h}))box.setAttribute(attr,String(value))
  const viewWidth=Math.min(820,Math.max(380,window.innerWidth*1.22))
  const viewHeight=Math.min(height,Math.round(viewWidth*.59))
  const left=Math.max(0,Math.min(820-viewWidth,x+10+(w-viewWidth)/2))
  const top=Math.max(0,Math.min(height-viewHeight,y+10+(h-viewHeight)/2))
  svg.setAttribute('viewBox',[left,top,viewWidth,viewHeight].join(' '))
}

export function setupGuide(detailed: () => boolean, hasSlip: () => boolean): void {
  const dialog=el<HTMLDialogElement>('guide')
  drawPayslip(el<SVGSVGElement>('payslipSample'))
  let current: GuideId='pay'
  let slip=true
  function show(){
    const before=beforeSlip[current]
    const [rect,text,example]=(!slip&&before)||guides[current]
    el('guideText').textContent=text
    el('guideExample').textContent=current==='pay'&&slip?(detailed()?'この例では 6,000,000円':'この例では 600万円'):example
    el('guideSwitch').hidden=!before
    el('guideSwitch').textContent=slip?'源泉徴収票がまだ届いていない場合':'源泉徴収票が手元にある場合'
    el('example').hidden=!rect||!slip
    el('payslip').hidden=!rect||slip
    if(rect&&slip)frame(el('formSample'),el('bbox'),rect,450)
    if(rect&&!slip)frame(el('payslipSample'),el('payslipBox'),rect,260)
    dialog.scrollTop=0
  }
  el('guideSwitch').onclick=()=>{slip=!slip;show()}
  el('dismiss').onclick=()=>dialog.close()
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
  for(const id of Object.keys(guides) as GuideId[]){
    const label=labelOf(id)
    const group=document.createElement('div')
    group.className='fieldName'
    label.before(group)
    group.append(label)
    const button=document.createElement('button')
    button.type='button'
    button.className='info'
    button.setAttribute('aria-label',labelText(label)+'の入力方法')
    button.setAttribute('aria-haspopup','dialog')
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="8.3"/><path d="M10 9v5" stroke-linecap="round"/><circle cx="10" cy="6" r=".5" fill="currentColor"/></svg>'
    group.append(button)
    const hint=label.querySelector('small')
    if(hint)group.append(hint)
    button.onclick=()=>{
      el('guideTitle').textContent=labelText(label)
      current=id
      slip=hasSlip()
      show()
      dialog.showModal()
    }
  }
}
