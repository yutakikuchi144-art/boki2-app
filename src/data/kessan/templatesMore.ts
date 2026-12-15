// 決算整理：パターンが1つだった論点に足した、問題の形が違うパターン
import type { Rng } from '../../lib/rng'
import { j, y } from '../journal/types'
import type { CalcField } from '../calc/types'
import { bs, pl, type KessanProblem } from './types'

const n = (v: number) => v.toLocaleString('ja-JP')
const PERIOD = '会計期間は×2年4月1日〜×3年3月31日（決算日は3月31日）。'
const TAX = 30
const DTX_LABELS: [string, string] = ['繰延税金負債', '繰延税金資産']
const sign = (v: number) => (v < 0 ? '−' : '')

type Def = { id: string; title: string; generate: (r: Rng) => KessanProblem }

// ---------- 満期保有目的債券 ----------

export const 満期保有目的債券More: Def[] = [
  {
    id: 'k-htm-2nd',
    title: '保有2年目（償却原価法＋未収利息）',
    generate: (r) => {
      let face = 0
      let price = 0
      let years = 0
      let diff = 0
      for (;;) {
        face = r.int(10, 50) * 100000
        price = r.pick([96, 96.5, 97, 97.5, 98, 98.5])
        years = r.pick([4, 5])
        diff = (face * (100 - price)) / 100
        if (Number.isInteger(diff / years)) break
      }
      const cost = face - diff
      const amort = diff / years
      const coupon = r.pick([1, 1.2, 1.5, 2, 2.4])
      const annual = (face * coupon) / 100
      const accrued = (annual * 3) / 12
      // 期首に前期末の未収分（3か月）を再振替しているので、整理前の利息は 12 − 3 ＝ 9か月分
      const pre = annual - accrued
      const bookPre = cost + amort
      return {
        text:
          `${PERIOD}×1年4月1日に、B社社債（額面 ${y(face)}、満期は${years}年後の3月31日、年利${coupon}%・利払いは年1回12月31日）を満期保有目的で@${price}円で取得した。` +
          '額面金額と取得価額の差額は金利の調整と認められるので、償却原価法（定額法）で処理している。当期は保有2年目である。' +
          '期首に前期末の未収利息の再振替仕訳は済んでいる。決算整理仕訳（償却と、利息の未収分）を行い、P/L・B/Sの金額を答えなさい。未収分は「未収有価証券利息」勘定で処理する。',
        table: [['決算整理前残高', `満期保有目的債券 ${y(bookPre)}、有価証券利息 ${y(pre)}`]],
        lines: j([['満期保有目的債券', amort], ['未収有価証券利息', accrued]], [['有価証券利息', amort + accrued]]),
        fields: [pl('interest', '有価証券利息', pre + amort + accrued), bs('carrying', '投資有価証券', bookPre + amort), bs('accrued', '未収収益', accrued)],
        hints: [
          '整理前の帳簿価額には、前期の1年分の償却がすでに入っている。当期分の1年分を加える。',
          '最後の利払日（12月31日）から3月31日までの3か月分の利息はまだ受け取っていないので、未収で計上する。整理前の有価証券利息は、期首の再振替で3か月分減っている。',
        ],
        why:
          '償却原価法では、額面と取得価額の差額を満期までの年数で割り、毎期同じ額を帳簿価額に加えて有価証券利息にする。2年目なら、整理前の帳簿価額は「取得価額 ＋ 1年分」。' +
          '利息は時間の経過で発生するので、最後の利払日から決算日までの分は未収として当期の収益にする。期首に前期の未収分を再振替しているので、受け取った1年分から前期分が差し引かれ、当期分の12か月だけが残る仕組み。',
        calc: [
          `差額：${n(face)} × (100 − ${price})/100 ＝ ${y(diff)}`,
          `1年分の償却額：${n(diff)} ÷ ${years}年 ＝ ${y(amort)}`,
          `投資有価証券：${n(bookPre)}（取得価額 ${n(cost)} ＋ 前期 ${n(amort)}） ＋ 当期 ${n(amort)} ＝ ${y(bookPre + amort)}`,
          `未収利息（1月〜3月）：${n(face)} × ${coupon}% × 3/12 ＝ ${y(accrued)}`,
          `有価証券利息：整理前 ${n(pre)}（受取12か月 − 再振替3か月） ＋ 未収 ${n(accrued)} ＋ 償却 ${n(amort)} ＝ ${y(pre + amort + accrued)}`,
        ],
        confusables: ['未収収益', '受取利息', '有価証券利息'],
      }
    },
  },
  {
    id: 'k-htm-premium',
    title: '額面より高く取得（償却額を減らす）',
    generate: (r) => {
      let face = 0
      let price = 0
      let years = 0
      let months = 12
      let prem = 0
      for (;;) {
        face = r.int(10, 50) * 100000
        price = r.pick([100.5, 101, 101.5, 102, 102.5, 103])
        years = r.pick([3, 4, 5])
        months = r.pick([12, 6])
        prem = (face * (price - 100)) / 100
        if (Number.isInteger((prem * months) / (12 * years))) break
      }
      const amort = (prem * months) / (12 * years)
      const cost = face + prem
      const coupon = r.pick([2, 2.4, 3, 3.6])
      const pre = (((face * coupon) / 100) * months) / 12
      const acq = months === 12 ? '×2年4月1日' : '×2年10月1日'
      return {
        text:
          `${PERIOD}${acq}に、C社社債（額面 ${y(face)}、満期は取得日の${years}年後、年利${coupon}%・利払日は9月末と3月末）を満期保有目的で@${price}円で取得した。` +
          '額面金額と取得価額の差額は金利の調整と認められるので、償却原価法（定額法・月割）で処理する。当期の利息の受取りは計上済みである。決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。',
        table: [['決算整理前残高', `満期保有目的債券 ${y(cost)}、有価証券利息 ${y(pre)}`]],
        lines: j([['有価証券利息', amort]], [['満期保有目的債券', amort]]),
        fields: [pl('interest', '有価証券利息', pre - amort), bs('carrying', '投資有価証券', cost - amort)],
        hints: [
          '額面より高く買ったので、満期に戻ってくる額面との差額は「損」になる。この差額を満期までの期間に配分する。',
          '帳簿価額を額面に向けて減らし、相手は有価証券利息を減らす（借方）。',
        ],
        why:
          '額面より高く買った社債は、満期には額面しか戻らないので、払いすぎた差額は利息を前払いしたのと同じ。償却原価法では、この差額を満期までの期間に配分して、毎期の帳簿価額を減らし、同じ額だけ有価証券利息を減らす。' +
          '割安で買ったときとは向きが逆になる（満期保有目的債券が貸方、有価証券利息が借方）。',
        calc: [
          `差額：${n(face)} × (${price} − 100)/100 ＝ ${y(prem)}`,
          `当期の償却額：${n(prem)} × ${months}か月/${years * 12}か月 ＝ ${y(amort)}`,
          `有価証券利息：${n(pre)} − ${n(amort)} ＝ ${y(pre - amort)}`,
          `投資有価証券：${n(cost)} − ${n(amort)} ＝ ${y(cost - amort)}`,
        ],
        confusables: ['受取利息', '有価証券評価損', 'その他有価証券'],
      }
    },
  },
]

// ---------- その他有価証券 ----------

function stocks(r: Rng, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const shares = r.int(1, 10) * 100
    const cost = r.int(5, 40) * 100
    const market = cost + r.int(-15, 15) * 10
    return { name: `${'ABC'[i]}社株式`, shares, cost, market }
  })
}

export const その他有価証券More: Def[] = [
  {
    id: 'k-afs-tax',
    title: '時価評価（税効果会計あり）',
    generate: (r) => {
      for (;;) {
        const list = stocks(r, 2)
        const costTotal = list.reduce((s, x) => s + x.shares * x.cost, 0)
        const marketTotal = list.reduce((s, x) => s + x.shares * x.market, 0)
        const d = marketTotal - costTotal
        if (d === 0 || list.some((x) => x.market <= 0)) continue
        const gain = d > 0
        const tax = (Math.abs(d) * TAX) / 100
        const net = Math.abs(d) - tax
        const dtx = gain ? '繰延税金負債' : '繰延税金資産'
        const fields: CalcField[] = [
          bs('bs', '投資有価証券', marketTotal),
          { id: 'dtx', label: 'B/S 繰延税金（金額と区分）', unit: '円', answer: tax, dir: gain ? 'fav' : 'unfav', dirLabels: DTX_LABELS, final: true },
          {
            id: 'diff',
            label: 'B/S その他有価証券評価差額金',
            unit: '円',
            answer: net,
            dir: gain ? 'fav' : 'unfav',
            dirLabels: ['プラス（貸方残高）', 'マイナス（借方残高）'],
            final: true,
          },
        ]
        return {
          text:
            `${PERIOD}保有するその他有価証券を期末の時価で評価する（全部純資産直入法）。評価差額には税効果会計を適用する（法定実効税率${TAX}%）。決算整理仕訳を行い、B/Sの金額を答えなさい。`,
          table: [
            ['決算整理前残高', `その他有価証券 ${y(costTotal)}`],
            ...list.map((s) => [s.name, `${n(s.shares)}株、取得原価 @${y(s.cost)}、期末時価 @${y(s.market)}`] as [string, string]),
          ],
          lines: gain
            ? j([['その他有価証券', d]], [['繰延税金負債', tax], ['その他有価証券評価差額金', net]])
            : j([['繰延税金資産', tax], ['その他有価証券評価差額金', net]], [['その他有価証券', -d]]),
          fields,
          hints: [
            '銘柄ごとの「時価 − 取得原価」を合計して、全体の評価差額を出す（プラスとマイナスが混ざっていれば差し引き）。',
            `評価差額の${TAX}%は将来の税金の増減なので繰延税金にし、残りの${100 - TAX}%だけをその他有価証券評価差額金にする。評価益なら繰延税金負債、評価損なら繰延税金資産。`,
          ],
          why:
            'その他有価証券の評価差額は、売ったときに課税（評価益）や節税（評価損）につながる。税効果会計では、その将来の税金の分を繰延税金負債（または資産）として先に計上し、純資産に入れる評価差額金は税金分を除いた額にする。' +
            '評価差額はP/Lを通さないので、相手は法人税等調整額ではなく、その他有価証券評価差額金から直接差し引く。',
          calc: [
            ...list.map((s) => `${s.name}：(@${n(s.market)} − @${n(s.cost)}) × ${n(s.shares)}株 ＝ ${sign(s.market - s.cost)}${y(Math.abs((s.market - s.cost) * s.shares))}`),
            `評価差額：${sign(d)}${y(Math.abs(d))}（${gain ? '評価益' : '評価損'}）`,
            `${dtx}：${n(Math.abs(d))} × ${TAX}% ＝ ${y(tax)}`,
            `その他有価証券評価差額金：${n(Math.abs(d))} − ${n(tax)} ＝ ${y(net)}（${gain ? '貸方' : '借方'}残高）`,
          ],
          confusables: ['法人税等調整額', '有価証券評価益', '有価証券評価損'],
        }
      }
    },
  },
  {
    id: 'k-afs-reverse',
    title: '期首の再振替が未処理（再振替と評価替え）',
    generate: (r) => {
      for (;;) {
        const shares = r.int(1, 10) * 100
        const cost = r.int(10, 40) * 100
        const m0 = cost + r.int(-15, 15) * 10
        const m1 = cost + r.int(-15, 15) * 10
        const d0 = (m0 - cost) * shares
        const d1 = (m1 - cost) * shares
        if (d0 === 0 || d1 === 0) continue
        const reversal: [string, number][][] = d0 > 0 ? [[['その他有価証券評価差額金', d0]], [['その他有価証券', d0]]] : [[['その他有価証券', -d0]], [['その他有価証券評価差額金', -d0]]]
        const valuation: [string, number][][] = d1 > 0 ? [[['その他有価証券', d1]], [['その他有価証券評価差額金', d1]]] : [[['その他有価証券評価差額金', -d1]], [['その他有価証券', -d1]]]
        return {
          text:
            `${PERIOD}D社株式${n(shares)}株をその他有価証券として保有している（全部純資産直入法、税効果は考慮しない）。前期末に時価で評価替えしたが、当期首の再振替仕訳が未処理である。` +
            '期首の再振替仕訳と期末の評価替えの仕訳を行い（2つの仕訳は相殺せずに書く）、B/Sの金額を答えなさい。',
          table: [
            ['決算整理前残高', `その他有価証券 ${y(m0 * shares)}、その他有価証券評価差額金 ${y(Math.abs(d0))}（${d0 > 0 ? '貸方' : '借方'}残高）`],
            ['D社株式', `取得原価 @${y(cost)}、前期末時価 @${y(m0)}、当期末時価 @${y(m1)}`],
          ],
          lines: [...j(reversal[0], reversal[1]), ...j(valuation[0], valuation[1])],
          fields: [
            bs('bs', '投資有価証券', m1 * shares),
            {
              id: 'diff',
              label: 'B/S その他有価証券評価差額金',
              unit: '円',
              answer: Math.abs(d1),
              dir: d1 > 0 ? 'fav' : 'unfav',
              dirLabels: ['プラス（貸方残高）', 'マイナス（借方残高）'],
              final: true,
            },
          ],
          hints: [
            '期首の再振替：前期末の評価替えの仕訳を逆にして、帳簿価額を取得原価に戻す。',
            '期末の評価替えは、取得原価と当期末時価の差額で行う（前期末時価との差額ではない）。',
          ],
          why:
            'その他有価証券の評価差額は、売却するまで確定しない一時的なもの。そのため翌期首に再振替仕訳で取り消して取得原価に戻し（洗替法）、期末にあらためて取得原価と時価の差額で評価替えする。' +
            '再振替をしないまま当期末の差額を計上すると、前期の差額と二重になってしまう。',
          calc: [
            `前期末の評価差額：(@${n(m0)} − @${n(cost)}) × ${n(shares)}株 ＝ ${sign(d0)}${y(Math.abs(d0))} → 再振替で逆の仕訳`,
            `再振替後の帳簿価額：@${n(cost)} × ${n(shares)}株 ＝ ${y(cost * shares)}（取得原価）`,
            `当期末の評価差額：(@${n(m1)} − @${n(cost)}) × ${n(shares)}株 ＝ ${sign(d1)}${y(Math.abs(d1))}`,
            `投資有価証券：@${n(m1)} × ${n(shares)}株 ＝ ${y(m1 * shares)}`,
          ],
          confusables: ['有価証券評価益', '有価証券評価損', '売買目的有価証券'],
        }
      }
    },
  },
]

// ---------- 税効果会計（決算） ----------

const ADJ_LABELS: [string, string] = ['法人税等から差し引く（貸方）', '法人税等に加える（借方）']

export const 税効果More: Def[] = [
  {
    id: 'k-tax-both',
    title: '一時差異の発生と解消が同じ期にある',
    generate: (r) => {
      for (;;) {
        const t0 = r.int(5, 30) * 10000
        const rev = r.int(1, t0 / 10000) * 10000
        const add = r.int(1, 30) * 10000
        if (add === rev) continue
        const b0 = (t0 * TAX) / 100
        const adj = ((add - rev) * TAX) / 100
        const b1 = b0 + adj
        const up = adj > 0
        return {
          text:
            `${PERIOD}税効果会計を適用する（法定実効税率${TAX}%）。前期末の将来減算一時差異（貸倒引当金の繰入限度超過額）は${y(t0)}だった。` +
            `当期、そのうち${y(rev)}が損金に算入されて解消し、新たに貸倒引当金の繰入限度超過額が${y(add)}生じた。発生と解消を相殺して1つの仕訳で、決算整理仕訳を行い、P/L・B/Sの金額を答えなさい。`,
          table: [['決算整理前残高', `繰延税金資産 ${y(b0)}`]],
          lines: up ? j([['繰延税金資産', adj]], [['法人税等調整額', adj]]) : j([['法人税等調整額', -adj]], [['繰延税金資産', -adj]]),
          fields: [
            { id: 'adj', label: 'P/L 法人税等調整額', unit: '円', answer: Math.abs(adj), dir: up ? 'fav' : 'unfav', dirLabels: ADJ_LABELS, final: true },
            bs('dta', '繰延税金資産', b1),
          ],
          hints: [
            '期末に残っている一時差異 ＝ 前期末 − 解消 ＋ 発生。これに税率を掛けたものが期末の繰延税金資産。',
            '繰延税金資産が増えた分は法人税等調整額の貸方（税金費用を減らす）、減った分は借方。',
          ],
          why:
            '繰延税金資産は「期末に残っている将来減算一時差異 × 税率」で決まる。発生した差異は将来の税金を減らす効果を生み、解消した差異はその効果を使い終わったことを意味する。' +
            'そのため、期首から期末への繰延税金資産の増減だけ法人税等調整額を計上すれば、両方をまとめて処理できる。',
          calc: [
            `期末の一時差異：${n(t0)} − ${n(rev)} ＋ ${n(add)} ＝ ${y(t0 - rev + add)}`,
            `期末の繰延税金資産：${n(t0 - rev + add)} × ${TAX}% ＝ ${y(b1)}`,
            `増減：${n(b1)} − ${n(b0)} ＝ ${sign(adj)}${y(Math.abs(adj))}（＝(発生 ${n(add)} − 解消 ${n(rev)}) × ${TAX}%）`,
            up ? '増えたので法人税等調整額は貸方' : '減ったので法人税等調整額は借方',
          ],
          confusables: ['繰延税金負債', '法人税、住民税及び事業税', '未払法人税等'],
        }
      }
    },
  },
  {
    id: 'k-tax-pl',
    title: '法人税等と税効果を入れた損益計算書',
    generate: (r) => {
      const pretax = r.int(50, 300) * 10000
      const diff = r.int(1, 20) * 10000
      const tax = ((pretax + diff) * TAX) / 100
      const prepaid = Math.round((tax * r.int(30, 60)) / 100 / 1000) * 1000
      const dta = (diff * TAX) / 100
      const ni = pretax - tax + dta
      return {
        text:
          `${PERIOD}税引前当期純利益は${y(pretax)}である。当期に計上した貸倒引当金繰入のうち${y(diff)}は繰入限度を超えており、損金に算入されない。` +
          `課税所得に${TAX}%を掛けて法人税、住民税及び事業税を計上し、あわせて税効果会計（法定実効税率${TAX}%）を適用する。決算整理仕訳を行い、P/Lの金額を答えなさい。`,
        table: [['決算整理前残高', `仮払法人税等 ${y(prepaid)}（中間納付額）`]],
        lines: j(
          [['法人税、住民税及び事業税', tax], ['繰延税金資産', dta]],
          [['仮払法人税等', prepaid], ['未払法人税等', tax - prepaid], ['法人税等調整額', dta]],
        ),
        fields: [
          pl('tax', '法人税、住民税及び事業税', tax),
          { id: 'adj', label: 'P/L 法人税等調整額', unit: '円', answer: dta, dir: 'fav', dirLabels: ADJ_LABELS, final: true },
          pl('ni', '当期純利益', ni),
        ],
        hints: [
          `課税所得 ＝ 税引前当期純利益 ＋ 損金不算入額。税額 ＝ 課税所得 × ${TAX}%。`,
          '損金不算入額は将来減算一時差異なので、× 税率 を繰延税金資産に計上し、法人税等調整額（貸方）で税金費用を減らす。',
        ],
        why:
          '税金は税法の課税所得で決まるので、会計上の利益とずれる。税効果会計で一時差異の分を法人税等調整額で調整すると、P/Lの税金費用（法人税等 ± 法人税等調整額）が税引前当期純利益 × 税率 にそろい、利益と税金が対応する。' +
          `その結果、当期純利益は税引前当期純利益 × (1 − ${TAX}%) になる。`,
        calc: [
          `課税所得：${n(pretax)} ＋ ${n(diff)} ＝ ${y(pretax + diff)}`,
          `法人税、住民税及び事業税：${n(pretax + diff)} × ${TAX}% ＝ ${y(tax)}（未払法人税等 ${n(tax)} − ${n(prepaid)} ＝ ${y(tax - prepaid)}）`,
          `法人税等調整額：${n(diff)} × ${TAX}% ＝ ${y(dta)}（貸方）`,
          `当期純利益：${n(pretax)} − ${n(tax)} ＋ ${n(dta)} ＝ ${y(ni)}（＝ ${n(pretax)} × ${100 - TAX}%）`,
        ],
        confusables: ['繰延税金負債', '未払法人税等', '租税公課'],
      }
    },
  },
]

// ---------- 法人税等 ----------

export const 法人税等More: Def[] = [
  {
    id: 'k-income-tax-refund',
    title: '中間納付が多かった（還付）',
    generate: (r) => {
      const pretax = r.int(30, 200) * 10000
      const tax = (pretax * TAX) / 100
      const prepaid = Math.ceil((tax * r.int(110, 160)) / 100 / 1000) * 1000
      return {
        text:
          `${PERIOD}当期の税引前当期純利益は${y(pretax)}で、課税所得も同額である。課税所得に${TAX}%を掛けて法人税、住民税及び事業税を計上する。` +
          '中間納付額が確定した税額を上回っているので、差額は還付を受ける。決算整理仕訳を行い、P/L・B/Sの金額を答えなさい（税効果会計は考慮しない）。',
        table: [['決算整理前残高', `仮払法人税等 ${y(prepaid)}（中間納付額）`]],
        lines: j([['法人税、住民税及び事業税', tax], ['未収還付法人税等', prepaid - tax]], [['仮払法人税等', prepaid]]),
        fields: [pl('tax', '法人税、住民税及び事業税', tax), bs('refund', '未収還付法人税等', prepaid - tax), pl('ni', '当期純利益', pretax - tax)],
        hints: [`税額 ＝ 課税所得 × ${TAX}%。中間納付（仮払法人税等）と比べる。`, '払いすぎた分は戻ってくるので、未払ではなく「未収還付法人税等」（資産）にする。'],
        why:
          '中間納付は前期の実績などで先に払う概算額なので、期末に確定した税額より多いこともある。多く払った分は後で還付されるので、受け取る権利として未収還付法人税等（資産）を計上する。' +
          'P/Lの法人税等は、支払額ではなく当期の確定税額になる。',
        calc: [
          `税額：${n(pretax)} × ${TAX}% ＝ ${y(tax)}`,
          `還付額：${n(prepaid)} − ${n(tax)} ＝ ${y(prepaid - tax)}`,
          `当期純利益：${n(pretax)} − ${n(tax)} ＝ ${y(pretax - tax)}`,
        ],
        confusables: ['未払法人税等', '未収入金', '仮払金'],
      }
    },
  },
  {
    id: 'k-income-tax-adjust',
    title: '課税所得の計算（加算と減算）',
    generate: (r) => {
      for (;;) {
        const pretax = r.int(50, 300) * 10000
        const addBack = r.int(1, 15) * 10000
        const deduct = r.int(1, 10) * 10000
        const taxable = pretax + addBack - deduct
        const tax = (taxable * TAX) / 100
        if (taxable <= 0 || !Number.isInteger(tax)) continue
        const prepaid = Math.round((tax * r.int(30, 60)) / 100 / 1000) * 1000
        return {
          text:
            `${PERIOD}当期の税引前当期純利益は${y(pretax)}である。次の税務調整を行って課税所得を求め、${TAX}%を掛けて法人税、住民税及び事業税を計上する。` +
            '決算整理仕訳を行い、金額を答えなさい（税効果会計は考慮しない）。',
          table: [
            ['損金不算入（加算）', `交際費のうち損金に算入されない額 ${y(addBack)}`],
            ['益金不算入（減算）', `受取配当金のうち益金に算入されない額 ${y(deduct)}`],
            ['決算整理前残高', `仮払法人税等 ${y(prepaid)}（中間納付額）`],
          ],
          lines: j([['法人税、住民税及び事業税', tax]], [['仮払法人税等', prepaid], ['未払法人税等', tax - prepaid]]),
          fields: [
            { id: 'taxable', label: '課税所得', unit: '円', answer: taxable },
            pl('tax', '法人税、住民税及び事業税', tax),
            bs('payable', '未払法人税等', tax - prepaid),
          ],
          hints: [
            '会計上は費用でも税法上は損金にならないもの（損金不算入）は、利益に足し戻す（加算）。',
            '会計上は収益でも税法上は益金にならないもの（益金不算入）は、利益から差し引く（減算）。',
          ],
          // 要確認：受取配当金の益金不算入額は実際には持株比率などで決まる。ここでは問題で与えた額をそのまま使う。
          why:
            '税金は会計上の利益ではなく、税法の「益金 − 損金」で計算した課税所得にかかる。会計と税法で収益・費用の範囲が違う項目を、税引前当期純利益に加算・減算して課税所得を求める（税務調整）。' +
            '交際費の一部は税法上の損金にならないので加算し、受取配当金の一部は二重課税を避けるため益金にしないので減算する。',
          calc: [
            `課税所得：${n(pretax)} ＋ ${n(addBack)} − ${n(deduct)} ＝ ${y(taxable)}`,
            `税額：${n(taxable)} × ${TAX}% ＝ ${y(tax)}`,
            `未払法人税等：${n(tax)} − ${n(prepaid)} ＝ ${y(tax - prepaid)}`,
          ],
          confusables: ['租税公課', '法人税等調整額', '未払金'],
        }
      }
    },
  },
]
