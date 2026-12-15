import { directVariance, dirOf, inputUnits, overheadVariance } from '../../lib/costing'
import type { Rng } from '../../lib/rng'
import { c, n, nonZero, y, type CalcField } from './types'

/** 差異を「−43,000円（不利）」の形で */
const vt = (v: number) => `${v < 0 ? '−' : ''}${y(Math.abs(v))}（${v >= 0 ? '有利' : '不利'}）`
/** 計算式の中の符号付き数値 */
const sg = (v: number) => (v < 0 ? `−${n(-v)}` : n(v))
const pct = (rate: number) => `${Math.round(rate * 100)}%`

const variance = (id: string, label: string, v: number, final = true): CalcField => ({
  id,
  label,
  unit: '円',
  answer: Math.abs(v),
  dir: dirOf(v),
  final,
})

interface Production {
  completed: number
  begin: number
  bRate: number
  end: number
  eRate: number
  wip: boolean
  table: [string, string][]
}

function production(r: Rng): Production {
  const completed = r.int(8, 30) * 100
  if (!r.bool()) {
    return {
      completed,
      begin: 0,
      bRate: 0,
      end: 0,
      eRate: 0,
      wip: false,
      table: [['当月生産量', `${n(completed)}個（月初・月末仕掛品なし）`]],
    }
  }
  const rates = [0.2, 0.4, 0.5, 0.6, 0.8]
  const begin = r.int(1, 4) * 100
  const end = r.int(1, 5) * 100
  const bRate = r.pick(rates)
  const eRate = r.pick(rates)
  return {
    completed,
    begin,
    bRate,
    end,
    eRate,
    wip: true,
    table: [
      ['月初仕掛品', `${n(begin)}個（加工進捗度 ${pct(bRate)}）`],
      ['当月完成品', `${n(completed)}個`],
      ['月末仕掛品', `${n(end)}個（加工進捗度 ${pct(eRate)}）`],
    ],
  }
}

const NO_FRACTION = '計算の途中で端数は生じません。'

const WHY_DIRECT = (priceName: string, qtyName: string, qtyWord: string) =>
  `標準原価は「その生産量なら本来いくらで済むはずか」という目標の原価で、実際原価との差（総差異）を原因別に分けるのが差異分析。` +
  `${priceName}は単価の違いによる差で、実際に使った${qtyWord}全体にかかるので「実際${qtyWord}」を掛ける。` +
  `${qtyName}は使った${qtyWord}の多い少ないによる差で、単価の変動の影響を混ぜないよう「標準の単価」で評価する。` +
  `標準より実際が多くかかった（標準 − 実際がマイナス）なら不利差異で、勘定では借方に残るので借方差異ともいう。`

export default c('差異分析', [
  {
    id: 'calc-var-dm',
    title: '直接材料費の差異分析（ボックス図）',
    generate: (r) => {
      const p = production(r)
      // 材料は工程の始点で投入 → 仕掛品の進捗度は関係なく、数量そのものを使う
      const units = inputUnits(p.completed, p.begin, 1, p.end, 1)
      const stdPrice = r.int(20, 120) * 10
      const per = r.int(1, 5)
      const stdQty = units * per
      const actQty = stdQty + nonZero(r, -10, 12) * 10
      const actPrice = stdPrice + nonZero(r, -6, 6) * 5
      const v = directVariance({ stdPrice, stdQtyPerUnit: per, units, actPrice, actQty })
      const fields: CalcField[] = [
        ...(p.wip ? [{ id: 'units', label: '当月投入量', unit: '個' as const, answer: units }] : []),
        { id: 'stdQty', label: '標準消費量', unit: 'kg', answer: v.stdQty },
        { id: 'stdCost', label: '標準直接材料費', unit: '円', answer: v.stdCost },
        variance('price', '価格差異', v.price),
        variance('quantity', '数量差異', v.quantity),
        variance('total', '直接材料費の総差異', v.total),
      ]
      return {
        text: '当社は標準原価計算（パーシャル・プラン）を採用している。次の資料にもとづき、当月の直接材料費の標準原価と差異を求めなさい。差異は金額と、有利差異（貸方差異）か不利差異（借方差異）かを答えること。',
        table: [
          ['製品1個あたりの標準', `@${y(stdPrice)} × ${per}kg`],
          ...p.table,
          ...(p.wip ? ([['材料の投入', '工程の始点ですべて投入']] as [string, string][]) : []),
          ['実際の消費', `@${y(actPrice)} × ${n(actQty)}kg`],
        ],
        rounding: NO_FRACTION,
        fields,
        hints: [
          p.wip
            ? '材料は始点投入なので、当月投入量は「完成品 ＋ 月末仕掛品 − 月初仕掛品」（進捗度は使わない）。'
            : '標準消費量 ＝ 当月生産量 × 製品1個あたりの標準消費量。',
          '価格差異 ＝ (標準価格 − 実際価格) × 実際消費量、数量差異 ＝ (標準消費量 − 実際消費量) × 標準価格。マイナスなら不利。',
        ],
        why: WHY_DIRECT('価格差異', '数量差異', '消費量'),
        calc: [
          ...(p.wip
            ? [`当月投入量：完成品 ${n(p.completed)}個 ＋ 月末 ${n(p.end)}個 − 月初 ${n(p.begin)}個 ＝ ${n(units)}個（始点投入なので進捗度は使わない）`]
            : []),
          `標準消費量：${n(units)}個 × ${per}kg ＝ ${n(v.stdQty)}kg`,
          `標準直接材料費：@${n(stdPrice)}円 × ${n(v.stdQty)}kg ＝ ${y(v.stdCost)}`,
          `実際直接材料費：@${n(actPrice)}円 × ${n(actQty)}kg ＝ ${y(v.actCost)}`,
          `価格差異：(${n(stdPrice)} − ${n(actPrice)}) × ${n(actQty)}kg ＝ ${sg(v.price)}円 → ${vt(v.price)}`,
          `数量差異：(${n(v.stdQty)}kg − ${n(actQty)}kg) × @${n(stdPrice)}円 ＝ ${sg(v.quantity)}円 → ${vt(v.quantity)}`,
          `総差異：${n(v.stdCost)} − ${n(v.actCost)} ＝ ${sg(v.total)}円（価格差異 ＋ 数量差異と一致）`,
        ],
        formulas: [
          '標準直接材料費 ＝ 標準価格 × 標準消費量',
          '価格差異 ＝ (標準価格 − 実際価格) × 実際消費量',
          '数量差異 ＝ (標準消費量 − 実際消費量) × 標準価格',
          '計算結果がマイナス → 不利差異（借方差異）、プラス → 有利差異（貸方差異）',
        ],
        figure: {
          kind: 'box',
          costName: '直接材料費',
          priceName: '価格差異',
          qtyName: '数量差異',
          qtyUnit: 'kg',
          stdPrice,
          actPrice,
          stdQty: v.stdQty,
          actQty,
          stdCost: v.stdCost,
          price: v.price,
          quantity: v.quantity,
        },
      }
    },
  },
  {
    id: 'calc-var-dl',
    title: '直接労務費の差異分析（ボックス図）',
    generate: (r) => {
      const p = production(r)
      // 加工費は工程を通じて発生 → 仕掛品は進捗度を掛けた換算量で数える
      const units = inputUnits(p.completed, p.begin, p.bRate, p.end, p.eRate)
      const stdRate = r.int(20, 40) * 50
      const per = r.pick([1, 1.5, 2, 2.5, 3])
      const stdHours = units * per
      const actHours = stdHours + nonZero(r, -15, 15) * 10
      const actRate = stdRate + nonZero(r, -8, 8) * 5
      const totalGiven = r.bool()
      const v = directVariance({ stdPrice: stdRate, stdQtyPerUnit: per, units, actPrice: actRate, actQty: actHours })
      const fields: CalcField[] = [
        ...(p.wip ? [{ id: 'units', label: '当月投入量（換算量）', unit: '個' as const, answer: units }] : []),
        { id: 'stdHours', label: '標準直接作業時間', unit: '時間', answer: v.stdQty },
        { id: 'stdCost', label: '標準直接労務費', unit: '円', answer: v.stdCost },
        ...(totalGiven ? [{ id: 'actRate', label: '実際賃率', unit: '円' as const, answer: actRate }] : []),
        variance('price', '賃率差異', v.price),
        variance('quantity', '時間差異（作業時間差異）', v.quantity),
        variance('total', '直接労務費の総差異', v.total),
      ]
      return {
        text: '当社は標準原価計算（パーシャル・プラン）を採用している。次の資料にもとづき、当月の直接労務費の標準原価と差異を求めなさい。差異は金額と、有利差異（貸方差異）か不利差異（借方差異）かを答えること。',
        table: [
          ['製品1個あたりの標準', `@${y(stdRate)}（標準賃率） × ${per}時間`],
          ...p.table,
          totalGiven
            ? ['実際の発生', `直接労務費 ${y(v.actCost)}、直接作業時間 ${n(actHours)}時間`]
            : ['実際の発生', `@${y(actRate)}（実際賃率） × ${n(actHours)}時間`],
        ],
        rounding: NO_FRACTION,
        fields,
        hints: [
          p.wip
            ? '労務費は加工に応じて発生するので、仕掛品は「数量 × 加工進捗度」の換算量で数える：完成品 ＋ 月末換算量 − 月初換算量。'
            : '標準直接作業時間 ＝ 当月生産量 × 製品1個あたりの標準作業時間。',
          `賃率差異 ＝ (標準賃率 − 実際賃率) × 実際作業時間、時間差異 ＝ (標準作業時間 − 実際作業時間) × 標準賃率。${totalGiven ? '実際賃率は「実際直接労務費 ÷ 実際作業時間」。' : ''}`,
        ],
        why: WHY_DIRECT('賃率差異', '時間差異', '作業時間'),
        calc: [
          ...(p.wip
            ? [
                `当月投入量（換算量）：完成品 ${n(p.completed)}個 ＋ 月末 ${n(p.end)}個×${pct(p.eRate)} − 月初 ${n(p.begin)}個×${pct(p.bRate)} ＝ ${n(units)}個`,
              ]
            : []),
          `標準直接作業時間：${n(units)}個 × ${per}時間 ＝ ${n(v.stdQty)}時間`,
          `標準直接労務費：@${n(stdRate)}円 × ${n(v.stdQty)}時間 ＝ ${y(v.stdCost)}`,
          ...(totalGiven ? [`実際賃率：${y(v.actCost)} ÷ ${n(actHours)}時間 ＝ @${y(actRate)}`] : []),
          `実際直接労務費：@${n(actRate)}円 × ${n(actHours)}時間 ＝ ${y(v.actCost)}`,
          `賃率差異：(${n(stdRate)} − ${n(actRate)}) × ${n(actHours)}時間 ＝ ${sg(v.price)}円 → ${vt(v.price)}`,
          `時間差異：(${n(v.stdQty)}時間 − ${n(actHours)}時間) × @${n(stdRate)}円 ＝ ${sg(v.quantity)}円 → ${vt(v.quantity)}`,
          `総差異：${n(v.stdCost)} − ${n(v.actCost)} ＝ ${sg(v.total)}円（賃率差異 ＋ 時間差異と一致）`,
        ],
        formulas: [
          '標準直接労務費 ＝ 標準賃率 × 標準直接作業時間',
          '賃率差異 ＝ (標準賃率 − 実際賃率) × 実際直接作業時間',
          '時間差異 ＝ (標準直接作業時間 − 実際直接作業時間) × 標準賃率',
          '計算結果がマイナス → 不利差異（借方差異）、プラス → 有利差異（貸方差異）',
        ],
        figure: {
          kind: 'box',
          costName: '直接労務費',
          priceName: '賃率差異',
          qtyName: '時間差異',
          qtyUnit: '時間',
          stdPrice: stdRate,
          actPrice: actRate,
          stdQty: v.stdQty,
          actQty: actHours,
          stdCost: v.stdCost,
          price: v.price,
          quantity: v.quantity,
        },
      }
    },
  },
  {
    id: 'calc-var-oh',
    title: '製造間接費の差異分析（シュラッター図）',
    generate: (r) => {
      const p = production(r)
      const units = inputUnits(p.completed, p.begin, p.bRate, p.end, p.eRate)
      const per = r.pick([1, 1.5, 2, 2.5, 3])
      const stdHours = units * per
      const varRate = r.int(4, 16) * 50
      const fixedRate = r.int(6, 20) * 50
      const base = Math.round(stdHours / 100) * 100
      let normalHours = 0
      let actHours = 0
      do {
        normalHours = base + nonZero(r, -3, 5) * 100
        actHours = stdHours + nonZero(r, -15, 15) * 10
      } while (normalHours === actHours)
      const fixedBudget = fixedRate * normalHours
      const actual = varRate * actHours + fixedBudget + nonZero(r, -30, 30) * 1000
      const v = overheadVariance({ varRate, fixedRate, normalHours, stdHours, actHours, actual })
      const stdRate = varRate + fixedRate
      const fields: CalcField[] = [
        ...(p.wip ? [{ id: 'units', label: '当月投入量（換算量）', unit: '個' as const, answer: units }] : []),
        { id: 'stdHours', label: '標準直接作業時間（標準操業度）', unit: '時間', answer: stdHours },
        { id: 'applied', label: '標準配賦額', unit: '円', answer: v.applied },
        variance('budget', '予算差異', v.budget),
        variance('efficiency', '能率差異', v.efficiency),
        variance('operation', '操業度差異', v.operation),
        variance('total', '製造間接費の総差異', v.total),
      ]
      return {
        text:
          '当社は標準原価計算（パーシャル・プラン）を採用し、製造間接費は直接作業時間を基準に公式法変動予算で管理している。次の資料にもとづき、製造間接費の標準配賦額と差異を求めなさい。' +
          '能率差異は変動費と固定費の両方から計算すること。差異は金額と、有利差異（貸方差異）か不利差異（借方差異）かを答えること。',
        table: [
          ['標準配賦率', `@${y(stdRate)}/時間（変動費率 @${n(varRate)}円・固定費率 @${n(fixedRate)}円）`],
          ['製品1個あたりの標準直接作業時間', `${per}時間`],
          ['月間固定費予算', y(fixedBudget)],
          ['月間基準操業度', `${n(normalHours)}時間`],
          ...p.table,
          ['実際直接作業時間', `${n(actHours)}時間`],
          ['製造間接費の実際発生額', y(actual)],
        ],
        rounding: NO_FRACTION,
        fields,
        hints: [
          p.wip
            ? '標準操業度は「換算量 × 1個あたりの標準作業時間」。換算量 ＝ 完成品 ＋ 月末仕掛品×進捗度 − 月初仕掛品×進捗度。'
            : '標準操業度 ＝ 当月生産量 × 1個あたりの標準作業時間。標準配賦額 ＝ 標準配賦率 × 標準操業度。',
          '予算差異は「実際操業度での予算（変動費率×実際時間＋固定費予算）− 実際発生額」。能率差異は標準配賦率 × (標準 − 実際時間)、操業度差異は固定費率 × (実際 − 基準操業度)。',
        ],
        why:
          '製造間接費は、作業時間に比例する変動費と、毎月一定の固定費に分けて予算を立てる（公式法変動予算）。総差異（標準配賦額 − 実際発生額）を3つの原因に分ける：' +
          '予算差異は「その作業時間なら使ってよい予算」より使いすぎたか、能率差異は標準より作業時間がかかった（能率が悪かった）ことによる差、' +
          '操業度差異は工場の能力（基準操業度）を使い切れず固定費を配賦しきれなかった差。どれもマイナスなら不利差異（借方差異）。',
        calc: [
          ...(p.wip
            ? [
                `当月投入量（換算量）：${n(p.completed)}個 ＋ ${n(p.end)}個×${pct(p.eRate)} − ${n(p.begin)}個×${pct(p.bRate)} ＝ ${n(units)}個`,
              ]
            : []),
          `標準操業度：${n(units)}個 × ${per}時間 ＝ ${n(stdHours)}時間`,
          `標準配賦額：@${n(stdRate)}円 × ${n(stdHours)}時間 ＝ ${y(v.applied)}`,
          `予算許容額：@${n(varRate)}円 × ${n(actHours)}時間 ＋ ${n(fixedBudget)}円 ＝ ${y(v.allowed)}`,
          `予算差異：${n(v.allowed)} − ${n(actual)} ＝ ${sg(v.budget)}円 → ${vt(v.budget)}`,
          `能率差異：@${n(stdRate)}円 × (${n(stdHours)}時間 − ${n(actHours)}時間) ＝ ${sg(v.efficiency)}円 → ${vt(v.efficiency)}`,
          `操業度差異：@${n(fixedRate)}円 × (${n(actHours)}時間 − ${n(normalHours)}時間) ＝ ${sg(v.operation)}円 → ${vt(v.operation)}`,
          `総差異：${n(v.applied)} − ${n(actual)} ＝ ${sg(v.total)}円（3つの差異の合計と一致）`,
        ],
        formulas: [
          '標準配賦額 ＝ 標準配賦率 × 標準操業度',
          '予算差異 ＝ (変動費率 × 実際操業度 ＋ 固定費予算) − 実際発生額',
          '能率差異 ＝ 標準配賦率 × (標準操業度 − 実際操業度)',
          '操業度差異 ＝ 固定費率 × (実際操業度 − 基準操業度)',
        ],
        figure: {
          kind: 'shutter',
          varRate,
          fixedRate,
          stdHours,
          actHours,
          normalHours,
          applied: v.applied,
          budget: v.budget,
          efficiency: v.efficiency,
          operation: v.operation,
        },
      }
    },
  },
])
