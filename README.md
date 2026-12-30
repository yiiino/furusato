# ふるさと納税計算

年収だけで上限額の幅を出し、控除を入力すると1円単位で計算するサイトです。給与所得者向け、2026年分。https://furusato.data-fp.jp/ で公開しています。

ViteとTypeScriptで作った静的サイトです。入力内容はブラウザの外へ送りません。

```sh
npm ci
npm run dev      # 開発
npm run check    # 型チェック
npm test         # 計算のテスト（Node.js 22.18以降）
npm run build    # dist/index.html はそのまま開いても動く
npm run deploy   # 型チェック、テスト、ビルド、Cloudflare Workersへの公開
```

- `src/tax.ts`：税額と上限額の計算
- `src/main.ts`：画面
- `src/guide.ts`：入力欄のⓘの案内。源泉徴収票が届いていない場合の調べ方も含む
- `test/examples.ts`：[総務省の式](https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html)から求めた計算例

## 毎年の更新

手順、確認する値、出典、決まっている改正は [.claude/skills/update-tax-year/SKILL.md](.claude/skills/update-tax-year/SKILL.md) にまとめています。Claude CodeやCodexに「来年分に更新して」と頼むと、この手順に沿って作業します。

## 計算の範囲

- ざっくり計算の下限は社会保険料・iDeCo・生命保険・地震保険を最大まで積んだ金額です。医療費控除と住宅ローン控除は含みません。
- 住宅ローン控除がある場合は、控除の利用額が減らない範囲で上限を求めます。
- 特例控除の上限は市町村民税分と道府県民税分で別々に判定されます（地方税法37条の2、314条の7）。このため上限が下がるのは、税率が標準より低い名古屋市だけです（令和7年4月時点）。質問は増やさず、注意書きだけを載せています。
