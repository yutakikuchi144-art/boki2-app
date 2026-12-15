import { allowance, amortizedCost, incomeTax, inventoryClose, monthly, straightLineDep } from '../../lib/closing'
import { DB200_TABLE, db200Schedule } from '../../lib/depreciation'
import type { Rng } from '../../lib/rng'
import { j, y } from '../journal/types'
import { bs, k, pl, type KessanTemplate } from './types'
import { その他有価証券More, 法人税等More, 満期保有目的債券More, 税効果More } from './templatesMore'

const n = (v: number) => v.toLocaleString('ja-JP')
const PERIOD = '会計期間は×2年4月1日〜×3年3月31日（決算日は3月31日）。'
/** 当期中の m月1日 から 3月31日 までの月数 */
const monthsToEnd = (m: number) => (m >= 4 ? 16 - m : 4 - m)
const dateOf = (m: number) => `×${m >= 4 ? 2 : 3}年${m}月1日`

function inventoryData(r: Rng, withWriteDown: boolean) {
  const unitCost = r.int(20, 80) * 10
  const bookQty = r.int(10, 60) * 10
  const actualQty = bookQty - r.int(1, 6) * 2
  const nrv = withWriteDown ? unitCost - r.int(1, 8) * 5 : unitCost + r.int(1, 8) * 10
  const begin = r.int(20, 90) * 1000
  const purchase = unitCost * bookQty + r.int(200, 900) * 1000
  return { unitCost, bookQty, actualQty, nrv, begin, purchase, v: inventoryClose({ begin, purchase, unitCost, bookQty, actualQty, nrv }) }
}

const 売上原価 = k('売上原価', [
  {
    id: 'k-cogs-shiire',
    title: '仕入勘定で計算（棚卸減耗損・商品評価損）',
    generate: (r) => {
      const d = inventoryData(r, true)
      const { v } = d
      return {
        text:
          `${PERIOD}次の資料にもとづき、決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。売上原価は「仕入」の行で計算する。` +
          '棚卸減耗損と商品評価損は売上原価に含めず、独立の科目で表示する。',
        table: [
          ['決算整理前残高', `繰越商品 ${y(d.begin)}、仕入 ${y(d.purchase)}`],
          ['期末商品 帳簿棚卸', `${n(d.bookQty)}個（原価 @${y(d.unitCost)}）`],
          ['期末商品 実地棚卸', `${n(d.actualQty)}個（正味売却価額 @${y(d.nrv)}）`],
        ],
        lines: j(
          [['仕入', d.begin], ['繰越商品', v.bookValue], ['棚卸減耗損', v.shrinkage], ['商品評価損', v.writeDown]],
          [['繰越商品', d.begin], ['仕入', v.bookValue], ['繰越商品', v.shrinkage + v.writeDown]],
        ),
        fields: [pl('cogs', '売上原価', v.cogs), pl('shrink', '棚卸減耗損', v.shrinkage), pl('wd', '商品評価損', v.writeDown), bs('inv', '商品', v.inventory)],
        hints: [
          '「しーくりくりしー」：期首商品を仕入へ（仕入／繰越商品）、期末商品を仕入から繰越商品へ（繰越商品／仕入）。期末は帳簿棚卸高で振り替える。',
          '棚卸減耗損 ＝ 原価 × (帳簿数量 − 実地数量)、商品評価損 ＝ (原価 − 正味売却価額) × 実地数量。どちらも繰越商品を減らす。',
        ],
        why:
          '売上原価は「期首商品 ＋ 当期仕入 − 期末商品」。期首の在庫は当期に売ったと考えて仕入（費用）に加え、売れ残った期末在庫は仕入から除いて資産（繰越商品）に戻す。' +
          '帳簿上あるはずの数量より実際が少ない分（紛失など）は棚卸減耗損、売れる値段が原価を下回った分は商品評価損として、資産を減らして費用にする。B/Sの商品は、減耗と評価損を差し引いた後の金額になる。',
        calc: [
          `期末帳簿棚卸高：@${n(d.unitCost)} × ${n(d.bookQty)}個 ＝ ${y(v.bookValue)}`,
          `売上原価：${n(d.begin)} ＋ ${n(d.purchase)} − ${n(v.bookValue)} ＝ ${y(v.cogs)}`,
          `棚卸減耗損：@${n(d.unitCost)} × (${n(d.bookQty)} − ${n(d.actualQty)})個 ＝ ${y(v.shrinkage)}`,
          `商品評価損：(@${n(d.unitCost)} − @${n(d.nrv)}) × ${n(d.actualQty)}個 ＝ ${y(v.writeDown)}`,
          `B/S 商品：@${n(d.nrv)} × ${n(d.actualQty)}個 ＝ ${y(v.inventory)}（＝ ${n(v.bookValue)} − ${n(v.shrinkage)} − ${n(v.writeDown)}）`,
        ],
        confusables: ['売上原価', '商品', '貯蔵品'],
      }
    },
  },
  {
    id: 'k-cogs-genka',
    title: '売上原価勘定で計算（棚卸減耗損）',
    generate: (r) => {
      const d = inventoryData(r, false)
      const { v } = d
      return {
        text:
          `${PERIOD}次の資料にもとづき、決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。売上原価は「売上原価」勘定で計算する。` +
          '棚卸減耗損は売上原価に含めず、独立の科目で表示する。正味売却価額は原価を上回っている。',
        table: [
          ['決算整理前残高', `繰越商品 ${y(d.begin)}、仕入 ${y(d.purchase)}`],
          ['期末商品 帳簿棚卸', `${n(d.bookQty)}個（原価 @${y(d.unitCost)}）`],
          ['期末商品 実地棚卸', `${n(d.actualQty)}個（正味売却価額 @${y(d.nrv)}）`],
        ],
        lines: j(
          [['売上原価', d.begin], ['売上原価', d.purchase], ['繰越商品', v.bookValue], ['棚卸減耗損', v.shrinkage]],
          [['繰越商品', d.begin], ['仕入', d.purchase], ['売上原価', v.bookValue], ['繰越商品', v.shrinkage]],
        ),
        fields: [pl('cogs', '売上原価', v.cogs), pl('shrink', '棚卸減耗損', v.shrinkage), bs('inv', '商品', d.unitCost * d.actualQty)],
        hints: [
          '売上原価勘定に、期首商品（売上原価／繰越商品）と当期仕入（売上原価／仕入）を集め、期末商品を差し引く（繰越商品／売上原価）。',
          '棚卸減耗損 ＝ 原価 × (帳簿数量 − 実地数量)。正味売却価額が原価より高いので商品評価損は出ない。',
        ],
        why:
          '売上原価勘定を使う方法では、期首商品と当期仕入を売上原価勘定の借方に集め、売れ残った期末商品を貸方に移して資産（繰越商品）に戻す。残った借方の金額が売上原価になる。' +
          '実地棚卸で足りない分は棚卸減耗損として繰越商品を減らす。',
        calc: [
          `期末帳簿棚卸高：@${n(d.unitCost)} × ${n(d.bookQty)}個 ＝ ${y(v.bookValue)}`,
          `売上原価：${n(d.begin)} ＋ ${n(d.purchase)} − ${n(v.bookValue)} ＝ ${y(v.cogs)}`,
          `棚卸減耗損：@${n(d.unitCost)} × (${n(d.bookQty)} − ${n(d.actualQty)})個 ＝ ${y(v.shrinkage)}`,
          `B/S 商品：@${n(d.unitCost)} × ${n(d.actualQty)}個 ＝ ${y(d.unitCost * d.actualQty)}`,
        ],
        confusables: ['仕入', '商品', '商品評価損'],
      }
    },
  },
])

const 貸倒引当金 = k('貸倒引当金', [
  {
    id: 'k-allow-add',
    title: '差額補充法（繰入）',
    generate: (r) => {
      const ar0 = r.int(30, 90) * 10000
      const nr = r.int(10, 60) * 10000
      const nrName = r.pick(['受取手形', '電子記録債権'])
      const rate = r.pick([1, 2, 3])
      const twist = r.bool()
      const x = twist ? r.int(1, 5) * 10000 : 0
      const ar = ar0 - x
      const { required } = allowance({ receivables: ar + nr, ratePct: rate, balance: 0 })
      const after = Math.floor((required * r.int(20, 80)) / 100 / 100) * 100
      const balance = after + x
      const diff = required - after
      return {
        text:
          `${PERIOD}次の資料にもとづき、決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。売上債権の期末残高に対し${rate}%の貸倒引当金を差額補充法で設定する。` +
          (twist ? `なお、前期に発生した売掛金${y(x)}が当期に貸し倒れていたが、未処理である。` : ''),
        table: [['決算整理前残高', `売掛金 ${y(ar0)}、${nrName} ${y(nr)}、貸倒引当金 ${y(balance)}`]],
        lines: j([['貸倒引当金', x], ['貸倒引当金繰入', diff]], [['売掛金', x], ['貸倒引当金', diff]]),
        fields: [
          pl('expense', '貸倒引当金繰入', diff),
          bs('allow', '貸倒引当金', required),
          ...(twist ? [bs('ar', '売掛金', ar)] : []),
        ],
        hints: [
          twist ? '先に未処理の貸倒れを処理する。前期発生の売掛金なので、貸倒引当金を取り崩す（貸倒引当金／売掛金）。' : '設定額 ＝ (売掛金 ＋ ' + nrName + ') × ' + rate + '%。',
          '差額補充法：設定額と引当金の残高の差額だけ繰り入れる。',
        ],
        why:
          '貸倒引当金は、売上債権のうち将来回収できなくなりそうな分を見積もって、当期の費用（貸倒引当金繰入）にしておくもの。差額補充法では、残っている引当金との差額だけを繰り入れる。' +
          (twist ? '前期に発生した債権の貸倒れは、前期に設定した引当金でまかなうので、貸倒損失ではなく貸倒引当金を取り崩す。' : ''),
        calc: [
          ...(twist ? [`貸倒れの処理：貸倒引当金 ${n(balance)} − ${n(x)} ＝ ${y(after)}、売掛金 ${n(ar0)} − ${n(x)} ＝ ${y(ar)}`] : []),
          `設定額：(${n(ar)} ＋ ${n(nr)}) × ${rate}% ＝ ${y(required)}`,
          `繰入額：${n(required)} − ${n(after)} ＝ ${y(diff)}`,
        ],
        confusables: ['貸倒損失', '貸倒引当金戻入', '受取手形'],
      }
    },
  },
  {
    id: 'k-allow-rev',
    title: '差額補充法（戻入）',
    generate: (r) => {
      const ar = r.int(30, 90) * 10000
      const nr = r.int(10, 60) * 10000
      const nrName = r.pick(['受取手形', '電子記録債権'])
      const rate = r.pick([1, 2, 3])
      const { required } = allowance({ receivables: ar + nr, ratePct: rate, balance: 0 })
      const balance = required + r.int(1, 20) * 500
      const diff = balance - required
      return {
        text: `${PERIOD}次の資料にもとづき、決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。売上債権の期末残高に対し${rate}%の貸倒引当金を差額補充法で設定する。`,
        table: [['決算整理前残高', `売掛金 ${y(ar)}、${nrName} ${y(nr)}、貸倒引当金 ${y(balance)}`]],
        lines: j([['貸倒引当金', diff]], [['貸倒引当金戻入', diff]]),
        fields: [pl('income', '貸倒引当金戻入', diff), bs('allow', '貸倒引当金', required)],
        hints: [`設定額 ＝ (売掛金 ＋ ${nrName}) × ${rate}%。`, '残高の方が多いときは、多すぎる分を取り崩して収益（貸倒引当金戻入）にする。'],
        why: '差額補充法では、必要な設定額に引当金の残高を合わせる。残高が設定額より多いときは、多すぎる分を戻し入れて、貸倒引当金戻入（収益）にする。',
        calc: [`設定額：(${n(ar)} ＋ ${n(nr)}) × ${rate}% ＝ ${y(required)}`, `戻入額：${n(balance)} − ${n(required)} ＝ ${y(diff)}`],
        confusables: ['貸倒引当金繰入', '償却債権取立益', '貸倒損失'],
      }
    },
  },
])

const 減価償却 = k('減価償却', [
  {
    id: 'k-dep-sl',
    title: '定額法（建物・期中取得の備品）',
    generate: (r) => {
      const life = r.pick([20, 25, 30, 40, 50])
      const bCost = life * r.int(10, 60) * 10000
      const years = r.int(3, 15)
      const a = straightLineDep(bCost, life)
      const bAccum = a * years
      const eLife = r.pick([4, 5, 6, 8, 10])
      const eCost = eLife * 12 * r.int(5, 30) * 100
      const m = r.pick([5, 6, 7, 8, 9, 10, 11, 12, 1, 2])
      const months = monthsToEnd(m)
      const b = straightLineDep(eCost, eLife, months)
      return {
        text: `${PERIOD}次の資料にもとづき、固定資産の減価償却の決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。記帳は間接法による。`,
        table: [
          ['建物', `取得原価 ${y(bCost)}、定額法・耐用年数${life}年・残存価額ゼロ、減価償却累計額 ${y(bAccum)}`],
          ['備品', `${dateOf(m)}に${y(eCost)}で取得し使用開始。定額法・耐用年数${eLife}年・残存価額ゼロ、月割計算`],
        ],
        lines: j([['減価償却費', a + b]], [['建物減価償却累計額', a], ['備品減価償却累計額', b]]),
        fields: [pl('dep', '減価償却費', a + b), bs('bAccum', '建物減価償却累計額', bAccum + a), bs('eAccum', '備品減価償却累計額', b)],
        hints: ['定額法：取得原価 ÷ 耐用年数 が1年分。', `期中に取得した備品は、使った月数分（${dateOf(m)}〜3月31日）だけ月割で償却する。`],
        why: '減価償却は、固定資産の取得原価を使う期間に分けて費用にする手続き。間接法では資産を直接減らさず、減価償却累計額（資産のマイナス）を積み上げる。期中に取得した資産は、使った月数分だけ償却する。',
        calc: [
          `建物：${n(bCost)} ÷ ${life}年 ＝ ${y(a)}`,
          `備品：${n(eCost)} ÷ ${eLife}年 × ${months}か月/12か月 ＝ ${y(b)}`,
          `減価償却費：${n(a)} ＋ ${n(b)} ＝ ${y(a + b)}`,
          `建物減価償却累計額：${n(bAccum)} ＋ ${n(a)} ＝ ${y(bAccum + a)}`,
        ],
        confusables: ['建物', '備品', '車両運搬具減価償却累計額'],
      }
    },
  },
  {
    id: 'k-dep-db',
    title: '200%定率法（保証額のチェック）',
    generate: (r) => {
      const life = r.pick([5, 8, 10])
      const t = DB200_TABLE[life]
      const cost = r.int(5, 40) * 100000
      const years = r.int(1, life - 2)
      const sched = db200Schedule(cost, life, years + 1)
      const accum = sched.slice(0, years).reduce((s, v) => s + v, 0)
      const dep = sched[years]
      const book = cost - accum
      const guarantee = Math.floor(cost * t.guarantee)
      const raw = Math.floor(book * t.rate)
      const switched = raw < guarantee
      return {
        text: `${PERIOD}次の資料にもとづき、備品の減価償却の決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。記帳は間接法、円未満は切り捨てる。`,
        table: [
          ['備品', `取得原価 ${y(cost)}（${years}年前の期首に取得）、減価償却累計額 ${y(accum)}`],
          ['償却方法', `200%定率法・耐用年数${life}年（償却率 ${t.rate}、改定償却率 ${t.revised}、保証率 ${t.guarantee}）`],
        ],
        lines: j([['減価償却費', dep]], [['備品減価償却累計額', dep]]),
        fields: [
          pl('dep', '減価償却費', dep),
          bs('accum', '備品減価償却累計額', accum + dep),
          { id: 'book', label: '備品の期末帳簿価額（取得原価 − 減価償却累計額）', unit: '円' as const, answer: cost - accum - dep, final: true },
        ],
        hints: [
          '定率法：期首帳簿価額（取得原価 − 累計額）× 償却率。',
          '計算した額が償却保証額（取得原価 × 保証率）を下回ったら、期首帳簿価額 × 改定償却率 に切り替える。',
        ],
        why:
          '定率法は、期首の帳簿価額に一定の率を掛けるので、はじめの年ほど償却額が大きい。そのままだと最後まで償却しきれないため、償却額が償却保証額を下回った年からは、改定償却率による毎年同額の償却に切り替える。',
        calc: [
          `期首帳簿価額：${n(cost)} − ${n(accum)} ＝ ${y(book)}`,
          `調整前の償却額：${n(book)} × ${t.rate} ＝ ${y(raw)}`,
          `償却保証額：${n(cost)} × ${t.guarantee} ＝ ${y(guarantee)}`,
          switched
            ? `${n(raw)} ＜ ${n(guarantee)} なので改定償却率に切り替え（前年までに切り替え済みなら同額）：${y(dep)}`
            : `${n(raw)} ≧ ${n(guarantee)} なので、そのまま ${y(dep)}`,
          `減価償却累計額：${n(accum)} ＋ ${n(dep)} ＝ ${y(accum + dep)}`,
        ],
        confusables: ['備品', '建物減価償却累計額'],
      }
    },
  },
])

const 満期保有目的債券 = k('満期保有目的債券', [
  {
    id: 'k-htm',
    title: '償却原価法（定額法）',
    generate: (r) => {
      let face = 0
      let price = 0
      let yearsToMaturity = 0
      let acqApr = true
      let diff = 0
      for (;;) {
        face = r.int(10, 50) * 100000
        price = r.pick([96, 96.5, 97, 97.5, 98, 98.5, 99])
        yearsToMaturity = r.pick([3, 4, 5])
        acqApr = r.bool()
        diff = (face * (100 - price)) / 100
        const mt = acqApr ? 12 : 6
        if (Number.isInteger(diff) && Number.isInteger((diff * mt) / (12 * yearsToMaturity))) break
      }
      const months = acqApr ? 12 : 6
      const cost = face - diff
      const coupon = r.pick([0.5, 1, 1.2, 1.5, 2])
      const interestPre = Math.round((((face * coupon) / 100) * months) / 12)
      const { amort, carrying } = amortizedCost({ face, cost, totalMonths: yearsToMaturity * 12, months })
      return {
        text:
          `${PERIOD}${acqApr ? '×2年4月1日' : '×2年10月1日'}に、A社社債（額面 ${y(face)}、満期は取得日の${yearsToMaturity}年後、年利${coupon}%・利払日は9月末と3月末）を満期保有目的で額面@100円につき@${price}円で取得した。` +
          '額面金額と取得価額の差額は金利の調整と認められるので、償却原価法（定額法・月割）で処理する。決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。',
        table: [['決算整理前残高', `満期保有目的債券 ${y(cost)}、有価証券利息 ${y(interestPre)}（当期の利払日の受取分は計上済み）`]],
        lines: j([['満期保有目的債券', amort]], [['有価証券利息', amort]]),
        fields: [pl('interest', '有価証券利息', interestPre + amort), bs('carrying', '投資有価証券', carrying)],
        hints: ['額面と取得価額の差額を、取得から満期までの月数で割って、当期に保有した月数分だけ帳簿価額に加える。', '相手科目は有価証券利息（利息の受取額の調整なので）。B/Sでは「投資有価証券」として表示する。'],
        why:
          '額面より安く買った社債は、満期に額面で返ってくるので、その差額は実質的に利息の一部。償却原価法では、この差額を満期までの期間に配分して、毎期の帳簿価額に加え、同じ額を有価証券利息に計上する。' +
          '満期保有目的債券は満期まで1年を超えるので、B/Sでは固定資産の「投資有価証券」として表示する。',
        calc: [
          `取得価額：${n(face)} × ${price}/100 ＝ ${y(cost)}`,
          `差額：${n(face)} − ${n(cost)} ＝ ${y(diff)}`,
          `当期の償却額：${n(diff)} × ${months}か月/${yearsToMaturity * 12}か月 ＝ ${y(amort)}`,
          `有価証券利息：${n(interestPre)} ＋ ${n(amort)} ＝ ${y(interestPre + amort)}`,
          `投資有価証券：${n(cost)} ＋ ${n(amort)} ＝ ${y(carrying)}`,
        ],
        confusables: ['受取利息', 'その他有価証券', '売買目的有価証券'],
      }
    },
  },
  ...満期保有目的債券More,
])

const その他有価証券 = k('その他有価証券', [
  {
    id: 'k-afs',
    title: '時価評価（全部純資産直入法）',
    generate: (r) => {
      const up = r.bool()
      const stocks = ['A社株式', 'B社株式'].map((name) => {
        const shares = r.int(1, 10) * 100
        const cost = r.int(5, 40) * 100
        const market = up ? cost + r.int(1, 15) * 10 : cost - r.int(1, Math.min(15, cost / 10 - 1)) * 10
        return { name, shares, cost, market }
      })
      const costTotal = stocks.reduce((s, x) => s + x.shares * x.cost, 0)
      const marketTotal = stocks.reduce((s, x) => s + x.shares * x.market, 0)
      const d = marketTotal - costTotal
      return {
        text: `${PERIOD}保有するその他有価証券を期末の時価で評価する（全部純資産直入法、税効果は考慮しない）。決算整理仕訳を行い、B/Sの金額を答えなさい。`,
        table: [
          ['決算整理前残高', `その他有価証券 ${y(costTotal)}`],
          ...stocks.map((s) => [s.name, `${n(s.shares)}株、取得原価 @${y(s.cost)}、期末時価 @${y(s.market)}`] as [string, string]),
        ],
        lines: up ? j([['その他有価証券', d]], [['その他有価証券評価差額金', d]]) : j([['その他有価証券評価差額金', -d]], [['その他有価証券', -d]]),
        fields: [
          bs('bs', '投資有価証券', marketTotal),
          {
            id: 'diff',
            label: 'B/S その他有価証券評価差額金',
            unit: '円' as const,
            answer: Math.abs(d),
            dir: up ? ('fav' as const) : ('unfav' as const),
            dirLabels: ['プラス（貸方残高）', 'マイナス（借方残高）'] as [string, string],
            final: true,
          },
        ],
        hints: ['時価 − 取得原価 の差額を、銘柄ごとに出して合計する。', '評価差額は損益にせず、純資産の「その他有価証券評価差額金」に直接計上する。'],
        why:
          'その他有価証券は、すぐ売るわけでも満期まで持つわけでもない株式などで、B/Sには時価で載せる。ただし売るまで損益は確定していないので、評価差額はP/Lに入れず、純資産の「その他有価証券評価差額金」に直接入れる（全部純資産直入法）。' +
          'B/Sでは「投資有価証券」として表示する。',
        calc: [
          ...stocks.map((s) => `${s.name}：(@${n(s.market)} − @${n(s.cost)}) × ${n(s.shares)}株 ＝ ${s.market >= s.cost ? '' : '−'}${y(Math.abs((s.market - s.cost) * s.shares))}`),
          `評価差額：${d >= 0 ? '' : '−'}${y(Math.abs(d))}（${up ? '貸方' : '借方'}残高）`,
          `投資有価証券：${n(costTotal)} ${d >= 0 ? '＋' : '−'} ${n(Math.abs(d))} ＝ ${y(marketTotal)}`,
        ],
        confusables: ['有価証券評価益', '有価証券評価損', '売買目的有価証券'],
      }
    },
  },
  ...その他有価証券More,
])

const 経過勘定 = k('経過勘定', [
  {
    id: 'k-prepaid',
    title: '前払費用（保険料の再振替）',
    generate: (r) => {
      const annual = 12 * r.int(2, 30) * 1000
      const m = r.pick([5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3])
      const after = m >= 4 ? m - 4 : m + 8
      const prepaid = monthly(annual, after)
      const pre = prepaid + annual
      return {
        text:
          `${PERIOD}保険料は毎年${m}月1日に向こう1年分（毎年同額）を支払っている。前期末にも前払分を計上し、当期首に再振替仕訳を行っている。` +
          '決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。前払分は「前払保険料」勘定で処理する。',
        table: [['決算整理前残高', `保険料 ${y(pre)}`]],
        lines: j([['前払保険料', prepaid]], [['保険料', prepaid]]),
        fields: [pl('expense', '保険料', annual), bs('prepaid', '前払費用', prepaid)],
        hints: [
          '残高には「期首に再振替した前期の前払分」＋「当期に払った1年分」が入っている。つまり12か月より多い。',
          `当期に払った1年分のうち、翌期（4月1日〜）に当たる月数分を前払にする。`,
        ],
        why:
          '費用は、その期に受けたサービスの分だけを計上する。当期に支払った保険料のうち翌期分は、まだサービスを受けていないので資産（前払費用）に振り替える。' +
          '期首には前期の前払分を保険料に戻している（再振替）ので、決算整理前の残高は12か月分より多くなっている。B/Sでは「前払費用」として表示する。',
        calc: [
          `1か月分：${n(annual)} ÷ 12 ＝ ${y(annual / 12)}`,
          `決算整理前残高の内訳：再振替 ${after}か月分 ＋ 当期支払12か月分 ＝ ${12 + after}か月分 ＝ ${y(pre)}`,
          `前払分（×3年4月〜）：${y(annual / 12)} × ${after}か月 ＝ ${y(prepaid)}`,
          `P/L 保険料：${n(pre)} − ${n(prepaid)} ＝ ${y(annual)}（12か月分）`,
        ],
        confusables: ['前払費用', '未払費用', '前払金'],
      }
    },
  },
  {
    id: 'k-accrued',
    title: '未収収益・未払費用（利息）',
    generate: (r) => {
      const recv = r.bool()
      const principal = r.int(1, 10) * 1200000
      const rate = r.pick([1, 1.5, 2, 2.4, 3])
      const m = r.pick([6, 7, 8, 9, 10, 11, 12, 1, 2])
      const months = monthsToEnd(m)
      const accrued = Math.round(((principal * rate) / 100 / 12) * months)
      const pre = r.int(1, 30) * 1000
      const acct = recv ? '受取利息' : '支払利息'
      const accAcct = recv ? '未収利息' : '未払利息'
      return {
        text:
          `${PERIOD}${dateOf(m)}に、取引先${recv ? 'に' : 'から'}${y(principal)}を${recv ? '貸し付けた' : '借り入れた'}（期間1年、年利${rate}%、利息は返済時に元本とともに受け払いする）。` +
          `決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。利息の${recv ? '未収分は「未収利息」' : '未払分は「未払利息」'}勘定で処理し、月割で計算する。`,
        table: [['決算整理前残高', `${recv ? '貸付金' : '借入金'} ${y(principal)}、${acct} ${y(pre)}（ほかの${recv ? '貸付金' : '借入金'}の分）`]],
        lines: recv ? j([['未収利息', accrued]], [['受取利息', accrued]]) : j([['支払利息', accrued]], [['未払利息', accrued]]),
        fields: [pl('pl', acct, pre + accrued), bs('bs', recv ? '未収収益' : '未払費用', accrued)],
        hints: [
          `${dateOf(m)}から3月31日までの${months}か月分の利息は、当期に${recv ? '稼いだ' : '発生した'}が、まだ${recv ? '受け取って' : '支払って'}いない。`,
          `利息 ＝ 元本 × 年利 × 月数/12。相手は${accAcct}（B/Sでは「${recv ? '未収収益' : '未払費用'}」）。`,
        ],
        why: `${recv ? '収益' : '費用'}は、お金の受け払いではなく、時間の経過に応じてその期の分を計上する。当期分の利息は${recv ? '受け取る' : '支払う'}のが翌期でも当期の${recv ? '収益' : '費用'}なので、${accAcct}（${recv ? '資産' : '負債'}）を相手に計上する。`,
        calc: [
          `当期分の利息：${n(principal)} × ${rate}% × ${months}か月/12か月 ＝ ${y(accrued)}`,
          `P/L ${acct}：${n(pre)} ＋ ${n(accrued)} ＝ ${y(pre + accrued)}`,
        ],
        confusables: recv ? ['未収入金', '未収収益', '前払利息'] : ['未払金', '未払費用', '支払利息'],
      }
    },
  },
])

const 税効果 = k('税効果会計（決算）', [
  {
    id: 'k-tax-effect',
    title: '将来減算一時差異（繰延税金資産）',
    generate: (r) => {
      const arise = r.bool()
      const kind = r.pick(['貸倒引当金の繰入限度超過額', '減価償却費の償却限度超過額'])
      const base = r.int(1, 20) * 10000
      const amt = (base * 30) / 100
      const b0 = (arise ? r.int(1, 30) * 1000 : amt + r.int(1, 30) * 1000)
      const after = arise ? b0 + amt : b0 - amt
      return {
        text:
          `${PERIOD}税効果会計を適用する（法定実効税率30%）。` +
          (arise
            ? `当期の決算で計上した費用のうち、${kind} ${y(base)} は税法上、当期の損金に算入されない。`
            : `前期に損金不算入とした${kind} ${y(base)} が、当期に損金算入（認容）された。`) +
          '決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。',
        table: [['決算整理前残高', `繰延税金資産 ${y(b0)}`]],
        lines: arise ? j([['繰延税金資産', amt]], [['法人税等調整額', amt]]) : j([['法人税等調整額', amt]], [['繰延税金資産', amt]]),
        fields: [
          {
            id: 'adj',
            label: 'P/L 法人税等調整額',
            unit: '円' as const,
            answer: amt,
            dir: arise ? ('fav' as const) : ('unfav' as const),
            dirLabels: ['法人税等から差し引く（貸方）', '法人税等に加える（借方）'] as [string, string],
            final: true,
          },
          bs('dta', '繰延税金資産', after),
        ],
        hints: [
          '会計上の費用が税法上まだ損金にならない → 今は税金を多めに払うが、将来損金になったとき税金が減る（将来減算一時差異）。',
          arise ? '差異 × 30% を繰延税金資産に計上し、相手は法人税等調整額（貸方）。' : '差異が解消したら、計上していた繰延税金資産を取り崩す（相手は法人税等調整額の借方）。',
        ],
        why:
          '会計上の費用と税法上の損金のタイミングがずれると、P/Lの税引前利益と法人税等が対応しなくなる。税効果会計では、ずれ（一時差異）× 税率 の分だけ法人税等を調整して、利益と税金を対応させる。' +
          '将来の税金を減らす効果は、税金の前払いのようなものなので「繰延税金資産」として計上する。',
        calc: [
          `一時差異 × 税率：${n(base)} × 30% ＝ ${y(amt)}`,
          arise ? `繰延税金資産：${n(b0)} ＋ ${n(amt)} ＝ ${y(after)}` : `繰延税金資産：${n(b0)} − ${n(amt)} ＝ ${y(after)}`,
          arise ? '法人税等調整額は貸方（法人税等を減らす）' : '法人税等調整額は借方（法人税等を増やす）',
        ],
        confusables: ['繰延税金負債', '法人税、住民税及び事業税', '未払法人税等'],
      }
    },
  },
  ...税効果More,
])

const 法人税等 = k('法人税等', [
  {
    id: 'k-income-tax',
    title: '法人税等の計上（中間納付あり）',
    generate: (r) => {
      const pretax = r.int(50, 300) * 10000
      const addBack = r.int(0, 10) * 10000
      const { tax, netIncome } = incomeTax({ pretax, addBack, ratePct: 30, prepaid: 0 })
      const prepaid = Math.round((tax * r.int(30, 60)) / 100 / 1000) * 1000
      return {
        text:
          `${PERIOD}当期の税引前当期純利益は${y(pretax)}である。` +
          (addBack ? `税法上、損金に算入されない費用が${y(addBack)}ある。` : '') +
          '課税所得に30%を掛けて法人税、住民税及び事業税を計上する。決算整理仕訳を行い、P/L・B/Sの金額を答えなさい（税効果会計は考慮しない）。',
        table: [['決算整理前残高', `仮払法人税等 ${y(prepaid)}（中間納付額）`]],
        lines: j([['法人税、住民税及び事業税', tax]], [['仮払法人税等', prepaid], ['未払法人税等', tax - prepaid]]),
        fields: [pl('tax', '法人税、住民税及び事業税', tax), bs('payable', '未払法人税等', tax - prepaid), pl('ni', '当期純利益', netIncome)],
        hints: [`課税所得 ＝ 税引前当期純利益${addBack ? ' ＋ 損金不算入額' : ''}。税額 ＝ 課税所得 × 30%。`, '中間納付で仮払法人税等にしてある分を差し引いた残りが、未払法人税等。'],
        why:
          '法人税などの税金は、期末に1年分の利益（課税所得）にもとづいて確定する。期中に中間納付した分は仮払法人税等（資産）にしてあるので、決算でそれを取り崩し、残りを翌期に納める未払法人税等（負債）にする。',
        calc: [
          `課税所得：${n(pretax)}${addBack ? ` ＋ ${n(addBack)}` : ''} ＝ ${y(pretax + addBack)}`,
          `税額：${n(pretax + addBack)} × 30% ＝ ${y(tax)}`,
          `未払法人税等：${n(tax)} − ${n(prepaid)} ＝ ${y(tax - prepaid)}`,
          `当期純利益：${n(pretax)} − ${n(tax)} ＝ ${y(netIncome)}`,
        ],
        confusables: ['法人税等調整額', '未払金', '租税公課'],
      }
    },
  },
  ...法人税等More,
])

export const KESSAN_TEMPLATES: KessanTemplate[] = [
  ...売上原価,
  ...貸倒引当金,
  ...減価償却,
  ...満期保有目的債券,
  ...その他有価証券,
  ...経過勘定,
  ...税効果,
  ...法人税等,
]
