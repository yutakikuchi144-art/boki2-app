import { applyVariance, dirOf } from '../../lib/costing'
import type { Rng } from '../../lib/rng'
import { c, n, nonZero, y, type CalcField, type CalcProblem } from './types'

const vt = (v: number) => `${v < 0 ? '−' : ''}${y(Math.abs(v))}（${v >= 0 ? '有利' : '不利'}）`
const sg = (v: number) => (v < 0 ? `−${n(-v)}` : n(v))
const variance = (id: string, label: string, v: number): CalcField => ({ id, label, unit: '円', answer: Math.abs(v), dir: dirOf(v), final: true })

const WHY =
  '製造間接費は実際額が月末まで確定しないので、年初に決めた予定配賦率 × 実際の作業時間で製品に配賦する（予定配賦）。実際発生額との差が製造間接費配賦差異で、これを原因別に2つに分ける。' +
  '予算差異は「その月に使ってよい予算」と実際に使った額の差で、使いすぎなら不利。操業度差異は、工場の能力（基準操業度）に対して作業時間が少なく、固定費を配賦しきれなかった分で、基準操業度に届かなければ不利。' +
  'どちらもマイナス（予定 − 実際 ＜ 0）なら不利差異で、借方に残るので借方差異ともいう。'

function fixedBudget(r: Rng): CalcProblem {
  const monthlyHours = r.int(10, 40) * 100
  const annualHours = monthlyHours * 12
  const rate = r.int(4, 20) * 50
  const annualBudget = rate * annualHours
  const monthlyBudget = rate * monthlyHours
  const actHours = monthlyHours + nonZero(r, -20, 10) * 10
  // 配賦差異が0になる組み合わせは避ける
  let actual = 0
  do actual = monthlyBudget + nonZero(r, -30, 30) * 1000
  while (actual === rate * actHours)
  const v = applyVariance({ kind: 'fixed', annualBudget, annualHours, actHours, actual })
  return {
    text:
      '当工場では製造間接費を直接作業時間を基準に予定配賦しており、予算は固定予算である。次の資料にもとづき、当月の予定配賦額と製造間接費配賦差異を求め、配賦差異を予算差異と操業度差異に分けなさい。差異は金額と、有利差異（貸方差異）か不利差異（借方差異）かを答えること。',
    table: [
      ['年間製造間接費予算', y(annualBudget)],
      ['年間基準操業度', `${n(annualHours)}時間（毎月均等）`],
      ['当月の実際直接作業時間', `${n(actHours)}時間`],
      ['当月の製造間接費実際発生額', y(actual)],
    ],
    rounding: '割り切れる数値になっています。',
    fields: [
      { id: 'rate', label: '予定配賦率（1時間あたり）', unit: '円', answer: v.rate },
      { id: 'applied', label: '当月の予定配賦額', unit: '円', answer: v.applied },
      variance('total', '製造間接費配賦差異', v.total),
      variance('budget', '予算差異', v.budget),
      variance('operation', '操業度差異', v.operation),
    ],
    hints: [
      '予定配賦率 ＝ 年間予算 ÷ 年間基準操業度。予定配賦額 ＝ 予定配賦率 × 当月の実際作業時間。',
      '固定予算では、当月の予算額は作業時間にかかわらず「年間予算 ÷ 12」。予算差異 ＝ 月間予算 − 実際発生額、操業度差異 ＝ 予定配賦額 − 月間予算。',
    ],
    why: WHY + '固定予算では予算額が作業時間で変わらないので、予算差異は「月間予算 − 実際発生額」、残りが操業度差異になる。',
    calc: [
      `予定配賦率：${n(annualBudget)} ÷ ${n(annualHours)}時間 ＝ ${y(v.rate)}/時間`,
      `予定配賦額：@${n(v.rate)} × ${n(actHours)}時間 ＝ ${y(v.applied)}`,
      `配賦差異：${n(v.applied)} − ${n(actual)} ＝ ${sg(v.total)}円 → ${vt(v.total)}`,
      `月間予算：${n(annualBudget)} ÷ 12 ＝ ${y(monthlyBudget)}`,
      `予算差異：${n(monthlyBudget)} − ${n(actual)} ＝ ${sg(v.budget)}円 → ${vt(v.budget)}`,
      `操業度差異：${n(v.applied)} − ${n(monthlyBudget)} ＝ ${sg(v.operation)}円 → ${vt(v.operation)}（＝ @${n(v.rate)} × (${n(actHours)} − ${n(monthlyHours)})時間）`,
      `検算：予算差異 ＋ 操業度差異 ＝ ${sg(v.budget + v.operation)}円（配賦差異と一致）`,
    ],
    formulas: [
      '予定配賦率 ＝ 年間予算 ÷ 年間基準操業度、予定配賦額 ＝ 予定配賦率 × 実際操業度',
      '配賦差異 ＝ 予定配賦額 − 実際発生額',
      '固定予算：予算差異 ＝ 月間予算 − 実際発生額',
      '固定予算：操業度差異 ＝ 予定配賦額 − 月間予算 ＝ 予定配賦率 × (実際操業度 − 基準操業度)',
    ],
    figure: {
      kind: 'applyChart',
      budgetKind: 'fixed',
      rate: v.rate,
      varRate: 0,
      monthlyFixed: monthlyBudget,
      normalHours: monthlyHours,
      actHours,
      actual,
      applied: v.applied,
      allowed: v.allowed,
      budget: v.budget,
      operation: v.operation,
    },
  }
}

function formulaBudget(r: Rng): CalcProblem {
  const monthlyHours = r.int(10, 40) * 100
  const annualHours = monthlyHours * 12
  const varRate = r.int(4, 12) * 50
  const fixedRate = r.int(6, 16) * 50
  const annualFixed = fixedRate * annualHours
  const monthlyFixed = fixedRate * monthlyHours
  const actHours = monthlyHours + nonZero(r, -20, 10) * 10
  let actual = 0
  do actual = varRate * actHours + monthlyFixed + nonZero(r, -30, 30) * 1000
  while (actual === (varRate + fixedRate) * actHours)
  const v = applyVariance({ kind: 'formula', varRate, annualFixed, annualHours, actHours, actual })
  return {
    text:
      '当工場では製造間接費を直接作業時間を基準に予定配賦しており、予算は公式法変動予算である。次の資料にもとづき、当月の予定配賦額と製造間接費配賦差異を求め、配賦差異を予算差異と操業度差異に分けなさい。差異は金額と、有利差異（貸方差異）か不利差異（借方差異）かを答えること。',
    table: [
      ['変動費率', `@${y(varRate)}/時間`],
      ['年間固定費予算', y(annualFixed)],
      ['年間基準操業度', `${n(annualHours)}時間（毎月均等）`],
      ['当月の実際直接作業時間', `${n(actHours)}時間`],
      ['当月の製造間接費実際発生額', y(actual)],
    ],
    rounding: '割り切れる数値になっています。',
    fields: [
      { id: 'rate', label: '予定配賦率（1時間あたり）', unit: '円', answer: v.rate },
      { id: 'applied', label: '当月の予定配賦額', unit: '円', answer: v.applied },
      { id: 'allowed', label: '実際操業度における予算許容額', unit: '円', answer: v.allowed },
      variance('total', '製造間接費配賦差異', v.total),
      variance('budget', '予算差異', v.budget),
      variance('operation', '操業度差異', v.operation),
    ],
    hints: [
      '固定費率 ＝ 年間固定費予算 ÷ 年間基準操業度。予定配賦率 ＝ 変動費率 ＋ 固定費率。',
      '予算許容額 ＝ 変動費率 × 実際作業時間 ＋ 月間固定費予算。予算差異 ＝ 予算許容額 − 実際発生額、操業度差異 ＝ 固定費率 × (実際 − 基準操業度)。',
    ],
    why: WHY + '公式法変動予算では、予算額は作業時間に応じて「変動費率 × 実際時間 ＋ 固定費予算」と変わる。操業度差異は固定費だけから生じる（変動費は作業時間に比例して予算も増減するので差が出ない）。',
    calc: [
      `固定費率：${n(annualFixed)} ÷ ${n(annualHours)}時間 ＝ ${y(fixedRate)}/時間`,
      `予定配賦率：@${n(varRate)} ＋ @${n(fixedRate)} ＝ ${y(v.rate)}/時間`,
      `予定配賦額：@${n(v.rate)} × ${n(actHours)}時間 ＝ ${y(v.applied)}`,
      `配賦差異：${n(v.applied)} − ${n(actual)} ＝ ${sg(v.total)}円 → ${vt(v.total)}`,
      `予算許容額：@${n(varRate)} × ${n(actHours)}時間 ＋ ${n(monthlyFixed)}（${n(annualFixed)} ÷ 12） ＝ ${y(v.allowed)}`,
      `予算差異：${n(v.allowed)} − ${n(actual)} ＝ ${sg(v.budget)}円 → ${vt(v.budget)}`,
      `操業度差異：@${n(fixedRate)} × (${n(actHours)} − ${n(monthlyHours)})時間 ＝ ${sg(v.operation)}円 → ${vt(v.operation)}`,
      `検算：予算差異 ＋ 操業度差異 ＝ ${sg(v.budget + v.operation)}円（配賦差異と一致）`,
    ],
    formulas: [
      '予定配賦率 ＝ 変動費率 ＋ 固定費率（年間固定費予算 ÷ 年間基準操業度）',
      '予算許容額 ＝ 変動費率 × 実際操業度 ＋ 月間固定費予算',
      '予算差異 ＝ 予算許容額 − 実際発生額',
      '操業度差異 ＝ 固定費率 × (実際操業度 − 基準操業度)',
    ],
    figure: {
      kind: 'applyChart',
      budgetKind: 'formula',
      rate: v.rate,
      varRate,
      monthlyFixed,
      normalHours: monthlyHours,
      actHours,
      actual,
      applied: v.applied,
      allowed: v.allowed,
      budget: v.budget,
      operation: v.operation,
    },
  }
}

export default c('製造間接費配賦差異', [
  { id: 'calc-apply-fixed', title: '固定予算（予算差異・操業度差異）', generate: fixedBudget },
  { id: 'calc-apply-formula', title: '公式法変動予算（予算差異・操業度差異）', generate: formulaBudget },
])
