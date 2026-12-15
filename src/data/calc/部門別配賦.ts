import { directAllocation, reciprocalSimple, type DeptInput } from '../../lib/costing'
import type { Rng } from '../../lib/rng'
import { c, n, y, type CalcProblem } from './types'

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b

/** 割り切れるように補助部門費を決める */
function setup(r: Rng): DeptInput {
  const s1Ratio: [number, number, number] = [r.int(2, 6), r.int(1, 5), r.int(1, 3)]
  const s2Ratio: [number, number, number] = [r.int(2, 6), r.int(1, 5), r.int(1, 3)]
  const sa3 = s1Ratio[0] + s1Ratio[1] + s1Ratio[2]
  const sa2 = s1Ratio[0] + s1Ratio[1]
  const sb3 = s2Ratio[0] + s2Ratio[1] + s2Ratio[2]
  const sb2 = s2Ratio[0] + s2Ratio[1]
  // S1 は sa3 と sa2 で割り切れ、さらに S2 へ配る分が sb2 で割り切れるように
  const step1 = lcm(sa3 * sb2, sa2) * 100
  const step2 = lcm(sb3 * sa2, sb2) * 100
  const s1 = Math.max(1, Math.round((r.int(20, 60) * 10000) / step1)) * step1
  const s2 = Math.max(1, Math.round((r.int(15, 50) * 10000) / step2)) * step2
  return {
    p1: r.int(80, 200) * 10000,
    p2: r.int(60, 180) * 10000,
    s1,
    s2,
    s1Ratio,
    s2Ratio,
  }
}

const table = (d: DeptInput): [string, string][] => [
  ['部門費（第1次集計）', `切削部 ${y(d.p1)}、組立部 ${y(d.p2)}、動力部 ${y(d.s1)}、修繕部 ${y(d.s2)}`],
  ['動力部の用役提供（電力量）', `切削部 ${n(d.s1Ratio[0] * 100)}kWh、組立部 ${n(d.s1Ratio[1] * 100)}kWh、修繕部 ${n(d.s1Ratio[2] * 100)}kWh`],
  ['修繕部の用役提供（修繕時間）', `切削部 ${n(d.s2Ratio[0] * 10)}時間、組立部 ${n(d.s2Ratio[1] * 10)}時間、動力部 ${n(d.s2Ratio[2] * 10)}時間`],
]

const WHY_BASE =
  '補助部門（動力部・修繕部）は製品を直接つくらないので、その費用を、用役（電力・修繕）を使った割合で製造部門に配賦し、製造部門から製品に配賦できるようにする。'

function direct(r: Rng): CalcProblem {
  const d = setup(r)
  const res = directAllocation(d)
  const [a1, a2] = d.s1Ratio
  const [b1, b2] = d.s2Ratio
  return {
    text: '次の資料にもとづき、直接配賦法によって補助部門費を製造部門（切削部・組立部）に配賦し、配賦後の製造部門費を求めなさい。',
    table: table(d),
    rounding: '割り切れる数値になっています。',
    fields: [
      { id: 's1p1', label: '動力部費のうち切削部への配賦額', unit: '円', answer: res.s1ToP[0] },
      { id: 's2p1', label: '修繕部費のうち切削部への配賦額', unit: '円', answer: res.s2ToP[0] },
      { id: 'p1', label: '配賦後の切削部費', unit: '円', answer: res.p1Total, final: true },
      { id: 'p2', label: '配賦後の組立部費', unit: '円', answer: res.p2Total, final: true },
    ],
    hints: [
      '直接配賦法では、補助部門どうしの用役のやりとり（動力部→修繕部、修繕部→動力部）は無視する。',
      `動力部費は切削部と組立部の電力量だけの割合（${a1 * 100}：${a2 * 100}）で分ける。`,
    ],
    why:
      WHY_BASE +
      '直接配賦法は、補助部門どうしの用役の授受を無視して、製造部門の使用割合だけで一度に配賦する簡単な方法。そのため資料に補助部門への提供量があっても使わない。',
    calc: [
      `動力部費 → 切削部：${n(d.s1)} × ${n(a1 * 100)} ÷ (${n(a1 * 100)} ＋ ${n(a2 * 100)}) ＝ ${y(res.s1ToP[0])}`,
      `動力部費 → 組立部：${n(d.s1)} × ${n(a2 * 100)} ÷ ${n((a1 + a2) * 100)} ＝ ${y(res.s1ToP[1])}`,
      `修繕部費 → 切削部：${n(d.s2)} × ${n(b1 * 10)} ÷ (${n(b1 * 10)} ＋ ${n(b2 * 10)}) ＝ ${y(res.s2ToP[0])}`,
      `修繕部費 → 組立部：${n(d.s2)} × ${n(b2 * 10)} ÷ ${n((b1 + b2) * 10)} ＝ ${y(res.s2ToP[1])}`,
      `切削部費：${n(d.p1)} ＋ ${n(res.s1ToP[0])} ＋ ${n(res.s2ToP[0])} ＝ ${y(res.p1Total)}`,
      `組立部費：${n(d.p2)} ＋ ${n(res.s1ToP[1])} ＋ ${n(res.s2ToP[1])} ＝ ${y(res.p2Total)}`,
      `検算：${n(res.p1Total)} ＋ ${n(res.p2Total)} ＝ ${y(res.p1Total + res.p2Total)}（4部門の合計と一致）`,
    ],
    formulas: [
      '直接配賦法：補助部門費 × 各製造部門の使用量 ÷ 製造部門の使用量の合計',
      '補助部門どうしの用役の授受は無視する',
      '配賦後の製造部門費の合計 ＝ 第1次集計の全部門費の合計',
    ],
    figure: {
      kind: 'table',
      head: ['', '切削部', '組立部', '動力部', '修繕部'],
      rows: [
        ['部門費', n(d.p1), n(d.p2), n(d.s1), n(d.s2)],
        ['動力部費', n(res.s1ToP[0]), n(res.s1ToP[1]), '', ''],
        ['修繕部費', n(res.s2ToP[0]), n(res.s2ToP[1]), '', ''],
        ['製造部門費', n(res.p1Total), n(res.p2Total), '', ''],
      ],
      strong: [3],
    },
  }
}

function reciprocal(r: Rng): CalcProblem {
  const d = setup(r)
  const res = reciprocalSimple(d)
  const [a1, a2, a3] = d.s1Ratio
  const [b1, b2, b3] = d.s2Ratio
  const s1ToS2 = res.s1ToS2!
  const s2ToS1 = res.s2ToS1!
  const second = res.second!
  return {
    text: '次の資料にもとづき、相互配賦法（簡便法）によって補助部門費を製造部門（切削部・組立部）に配賦し、配賦後の製造部門費を求めなさい。第2次配賦は直接配賦法による。',
    table: table(d),
    rounding: '割り切れる数値になっています。',
    fields: [
      { id: 's1s2', label: '第1次配賦：動力部費のうち修繕部への配賦額', unit: '円', answer: s1ToS2 },
      { id: 's2s1', label: '第1次配賦：修繕部費のうち動力部への配賦額', unit: '円', answer: s2ToS1 },
      { id: 'second1', label: '第2次配賦：切削部への配賦額（動力部・修繕部の合計）', unit: '円', answer: second[0] },
      { id: 'p1', label: '配賦後の切削部費', unit: '円', answer: res.p1Total, final: true },
      { id: 'p2', label: '配賦後の組立部費', unit: '円', answer: res.p2Total, final: true },
    ],
    hints: [
      '第1次配賦では、補助部門どうしも含め、用役を使った全部門の割合で配賦する（自部門は除く）。',
      '第2次配賦では、第1次で他の補助部門から受け取った額だけを、製造部門の割合（直接配賦法）で配賦する。',
    ],
    why:
      WHY_BASE +
      '相互配賦法は補助部門どうしの用役のやりとりも反映する方法。簡便法では、第1次配賦で補助部門どうしにも配賦し、そこで受け取った額は第2次配賦で直接配賦法により製造部門へ配って終わりにする（何度も配賦を繰り返さない）。',
    calc: [
      `第1次 動力部費：${n(d.s1)} を ${a1 * 100}：${a2 * 100}：${a3 * 100}（切削・組立・修繕）で配賦 → ${n(res.s1ToP[0])}、${n(res.s1ToP[1])}、${n(s1ToS2)}`,
      `第1次 修繕部費：${n(d.s2)} を ${b1 * 10}：${b2 * 10}：${b3 * 10}（切削・組立・動力）で配賦 → ${n(res.s2ToP[0])}、${n(res.s2ToP[1])}、${n(s2ToS1)}`,
      `第2次 動力部に来た ${n(s2ToS1)} を ${a1 * 100}：${a2 * 100} で配賦 → ${n((s2ToS1 * a1) / (a1 + a2))}、${n((s2ToS1 * a2) / (a1 + a2))}`,
      `第2次 修繕部に来た ${n(s1ToS2)} を ${b1 * 10}：${b2 * 10} で配賦 → ${n((s1ToS2 * b1) / (b1 + b2))}、${n((s1ToS2 * b2) / (b1 + b2))}`,
      `第2次の切削部への配賦額：${n((s2ToS1 * a1) / (a1 + a2))} ＋ ${n((s1ToS2 * b1) / (b1 + b2))} ＝ ${y(second[0])}`,
      `切削部費：${n(d.p1)} ＋ ${n(res.s1ToP[0])} ＋ ${n(res.s2ToP[0])} ＋ ${n(second[0])} ＝ ${y(res.p1Total)}`,
      `組立部費：${n(d.p2)} ＋ ${n(res.s1ToP[1])} ＋ ${n(res.s2ToP[1])} ＋ ${n(second[1])} ＝ ${y(res.p2Total)}`,
      `検算：${n(res.p1Total)} ＋ ${n(res.p2Total)} ＝ ${y(res.p1Total + res.p2Total)}（4部門の合計と一致）`,
    ],
    formulas: [
      '第1次配賦：補助部門費 × 各部門の使用量 ÷ 自部門以外の使用量の合計',
      '第2次配賦：第1次で受け取った額 × 製造部門の使用量 ÷ 製造部門の使用量の合計（直接配賦法）',
      '配賦後の製造部門費の合計 ＝ 第1次集計の全部門費の合計',
    ],
    figure: {
      kind: 'table',
      head: ['', '切削部', '組立部', '動力部', '修繕部'],
      rows: [
        ['部門費', n(d.p1), n(d.p2), n(d.s1), n(d.s2)],
        ['第1次 動力部費', n(res.s1ToP[0]), n(res.s1ToP[1]), '', n(s1ToS2)],
        ['第1次 修繕部費', n(res.s2ToP[0]), n(res.s2ToP[1]), n(s2ToS1), ''],
        ['第2次 動力部費', n((s2ToS1 * a1) / (a1 + a2)), n((s2ToS1 * a2) / (a1 + a2)), '', ''],
        ['第2次 修繕部費', n((s1ToS2 * b1) / (b1 + b2)), n((s1ToS2 * b2) / (b1 + b2)), '', ''],
        ['製造部門費', n(res.p1Total), n(res.p2Total), '', ''],
      ],
      strong: [5],
    },
  }
}

export default c('部門別配賦', [
  { id: 'calc-dept-direct', title: '直接配賦法', generate: direct },
  { id: 'calc-dept-recip', title: '相互配賦法（簡便法）', generate: reciprocal },
])
