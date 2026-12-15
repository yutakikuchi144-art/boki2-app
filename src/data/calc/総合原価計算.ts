import { processCosting, roundTo } from '../../lib/costing'
import { c, n, y, type CalcProblem } from './types'
import type { Rng } from '../../lib/rng'

const pct = (rate: number) => `${Math.round(rate * 100)}%`
const pointWord = (p: number) => (p === 0 ? '工程の始点' : p === 1 ? '工程の終点' : `工程の${pct(p)}の時点`)
const BURDEN_LABELS: [string, string] = ['完成品のみ負担', '完成品と月末仕掛品の両者負担']

function generate(r: Rng, method: 'avg' | 'fifo'): CalcProblem {
  const burden = r.bool() ? 'completed' : 'both'
  const shison = r.bool() // true：仕損、false：減損
  const lossWord = shison ? '正常仕損' : '正常減損'
  const completed = r.int(8, 20) * 100
  const begin = r.int(1, 4) * 100
  const beginRate = r.pick([0.2, 0.4, 0.5, 0.6, 0.8])
  const end = r.int(1, 4) * 100
  let endRate: number
  let lossRate: number
  if (burden === 'completed') {
    // 月末仕掛品が仕損の発生点を通過していない → 完成品のみ負担
    if (r.bool()) {
      endRate = r.pick([0.4, 0.5, 0.6, 0.8])
      lossRate = 1
    } else {
      endRate = r.pick([0.2, 0.4, 0.5])
      lossRate = r.pick([0.6, 0.8])
    }
  } else {
    // 月末仕掛品も発生点を通過している → 両者負担
    if (r.bool()) {
      endRate = r.pick([0.4, 0.5, 0.6, 0.8])
      lossRate = 0
    } else {
      endRate = r.pick([0.6, 0.8])
      lossRate = r.pick([0.2, 0.4, 0.5])
    }
  }
  const loss = r.int(2, 8) * 10
  const scrapUnit = shison && r.bool() ? r.int(2, 10) * 10 : 0
  const scrap = loss * scrapUnit
  const input = completed + loss + end - begin

  // 単価が整数になるよう、分母 × 単価 から当月の費用を逆算する
  const um = r.int(10, 60) * 10
  const uc = r.int(10, 80) * 10
  const endEq = end * endRate
  const lossM = burden === 'completed' ? loss : 0
  const lossC = burden === 'completed' ? loss * lossRate : 0
  const scrapPool = burden === 'both' ? scrap : 0
  const beginMat = Math.round((um * begin * r.int(85, 110)) / 100 / 100) * 100
  const beginConv = Math.round((uc * begin * beginRate * r.int(85, 110)) / 100 / 100) * 100
  let inputMat: number
  let inputConv: number
  if (method === 'avg') {
    inputMat = um * (completed + lossM + end) + scrapPool - beginMat
    inputConv = roundTo(uc * (completed + lossC + endEq) - beginConv, 6)
  } else {
    inputMat = um * (completed - begin + lossM + end) + scrapPool
    inputConv = roundTo(uc * (completed - begin * beginRate + lossC + endEq), 6)
  }
  const res = processCosting({
    method, burden, begin, beginRate, beginMat, beginConv, inputMat, inputConv,
    completed, loss, lossRate, end, endRate, scrap,
  })
  const unitCost = roundTo(res.completedCost / completed, 0)
  const total = beginMat + beginConv + inputMat + inputConv
  const methodWord = method === 'avg' ? '平均法' : '先入先出法'

  const matDenText =
    method === 'avg'
      ? `完成品 ${n(completed)}${lossM ? ` ＋ 仕損 ${n(loss)}` : ''} ＋ 月末 ${n(end)}`
      : `完成品 ${n(completed)} − 月初 ${n(begin)}${lossM ? ` ＋ 仕損 ${n(loss)}` : ''} ＋ 月末 ${n(end)}`
  const convDenText =
    method === 'avg'
      ? `完成品 ${n(completed)}${lossC ? ` ＋ 仕損 ${n(lossC)}` : ''} ＋ 月末 ${n(endEq)}`
      : `完成品 ${n(completed)} − 月初 ${n(begin * beginRate)}${lossC ? ` ＋ 仕損 ${n(lossC)}` : ''} ＋ 月末 ${n(endEq)}`
  const matPoolText =
    method === 'avg'
      ? `(${n(beginMat)} ＋ ${n(inputMat)}${scrapPool ? ` − 評価額 ${n(scrap)}` : ''})`
      : scrapPool
        ? `(${n(inputMat)} − 評価額 ${n(scrap)})`
        : n(inputMat)
  const convPoolText = method === 'avg' ? `(${n(beginConv)} ＋ ${n(inputConv)})` : n(inputConv)

  return {
    text:
      `当工場では単純総合原価計算を採用し、月末仕掛品の評価は${methodWord}による。材料はすべて工程の始点で投入している。` +
      `${lossWord}は${pointWord(lossRate)}で発生し、その費用は度外視法で処理する（負担させる先は、発生点と月末仕掛品の進捗度から判断すること）。` +
      (scrap ? `仕損品には1個あたり${y(scrapUnit)}の評価額（処分価額）がある。` : shison ? '仕損品の評価額はない。' : '') +
      '次の資料にもとづき、月末仕掛品原価と完成品総合原価を求めなさい。',
    table: [
      ['月初仕掛品', `${n(begin)}個（加工進捗度 ${pct(beginRate)}）`],
      ['当月投入', `${n(input)}個`],
      ['完成品', `${n(completed)}個`],
      [lossWord, `${n(loss)}個（${pointWord(lossRate)}で発生）`],
      ['月末仕掛品', `${n(end)}個（加工進捗度 ${pct(endRate)}）`],
      ['月初仕掛品原価', `直接材料費 ${y(beginMat)}、加工費 ${y(beginConv)}`],
      ['当月製造費用', `直接材料費 ${y(inputMat)}、加工費 ${y(inputConv)}`],
    ],
    rounding: '完成品単位原価は円未満を四捨五入する。それ以外は割り切れる。',
    fields: [
      { id: 'burden', label: `${lossWord}費の負担`, unit: '円', dir: burden === 'completed' ? 'fav' : 'unfav', dirLabels: BURDEN_LABELS },
      { id: 'endEq', label: '月末仕掛品の加工費の完成品換算量', unit: '個', answer: endEq },
      { id: 'endMat', label: '月末仕掛品の直接材料費', unit: '円', answer: res.endMat },
      { id: 'endConv', label: '月末仕掛品の加工費', unit: '円', answer: res.endConv },
      { id: 'endCost', label: '月末仕掛品原価', unit: '円', answer: res.endCost, final: true },
      { id: 'completedCost', label: '完成品総合原価', unit: '円', answer: res.completedCost, final: true },
      { id: 'unitCost', label: '完成品単位原価', unit: '円', answer: unitCost, final: true },
    ],
    hints: [
      `${lossWord}の発生点（${pointWord(lossRate)}）と月末仕掛品の進捗度（${pct(endRate)}）を比べる。月末仕掛品が発生点を通過していれば両者負担、通過していなければ完成品のみ負担。`,
      method === 'avg'
        ? '平均法：(月初仕掛品原価 ＋ 当月製造費用) を「完成品 ＋ 月末仕掛品（完成品のみ負担なら仕損も）」の数量で割った単価で月末仕掛品を評価する。'
        : '先入先出法：当月製造費用だけを「当月投入分」の数量（完成品 − 月初 ＋ 月末、完成品のみ負担なら仕損も）で割った単価で月末仕掛品を評価する。',
      '材料は始点投入なので数量そのもの、加工費は「数量 × 進捗度」の換算量で按分する。',
    ],
    why:
      `正常な${shison ? '仕損' : '減損'}は製造に避けられないものなので、その費用は良品の原価に含める。度外視法では仕損・減損の費用を別に計算せず、按分の分母から仕損の数量を除くことで、自動的に良品に負担させる。` +
      '月末仕掛品が発生点をまだ通過していなければ、その仕損は完成品だけのために生じたので完成品のみ負担（分母に仕損を入れて月末仕掛品を先に計算し、残りを完成品へ）。' +
      '通過していれば両者のために生じたので、分母から仕損を除いて完成品と月末仕掛品の両方に負担させる。' +
      (scrap ? '仕損品の評価額は売れる分なので原価から差し引く：完成品のみ負担なら完成品原価から、両者負担なら按分前の材料費から差し引く。' : ''),
    calc: [
      `負担の判断：発生点 ${pct(lossRate)} ${burden === 'completed' ? '＞' : '≦'} 月末の進捗度 ${pct(endRate)}（${lossRate === 1 ? '終点発生' : lossRate === 0 ? '始点発生' : ''}）→ ${BURDEN_LABELS[burden === 'completed' ? 0 : 1]}`,
      `月末仕掛品の換算量：${n(end)}個 × ${pct(endRate)} ＝ ${n(endEq)}個`,
      `直接材料費：${matPoolText} ÷ (${matDenText}) × ${n(end)}個 ＝ ${y(res.endMat)}（@${n(res.matPool / res.matDen)}）`,
      `加工費：${convPoolText} ÷ (${convDenText}) × ${n(endEq)}個 ＝ ${y(res.endConv)}（@${n(res.convPool / res.convDen)}）`,
      `月末仕掛品原価：${n(res.endMat)} ＋ ${n(res.endConv)} ＝ ${y(res.endCost)}`,
      `完成品総合原価：${n(total)}（月初＋当月）${scrap ? ` − 評価額 ${n(scrap)}` : ''} − ${n(res.endCost)} ＝ ${y(res.completedCost)}`,
      `完成品単位原価：${n(res.completedCost)} ÷ ${n(completed)}個 ＝ ${n(roundTo(res.completedCost / completed, 4))} → ${y(unitCost)}`,
    ],
    formulas: [
      method === 'avg'
        ? '平均法：月末仕掛品 ＝ (月初仕掛品原価 ＋ 当月製造費用) ÷ (完成品 ＋ 月末仕掛品［＋ 仕損］) × 月末仕掛品'
        : '先入先出法：月末仕掛品 ＝ 当月製造費用 ÷ (完成品 − 月初仕掛品 ＋ 月末仕掛品［＋ 仕損］) × 月末仕掛品',
      '［＋ 仕損］は完成品のみ負担のときだけ入れる（両者負担なら分母から除く）',
      '加工費は数量の代わりに「数量 × 加工進捗度」（完成品換算量）を使う',
      '完成品総合原価 ＝ 月初仕掛品原価 ＋ 当月製造費用 − 月末仕掛品原価（− 仕損品評価額）',
    ],
    figure: {
      kind: 'wip',
      boxes: [
        {
          title: '直接材料費',
          left: [
            { label: '月初', qty: `${n(begin)}個`, amount: n(beginMat) },
            { label: '当月投入', qty: `${n(input)}個`, amount: n(inputMat) },
          ],
          right: [
            { label: '完成品', qty: `${n(completed)}個` },
            { label: lossWord.replace('正常', ''), qty: `${n(loss)}個`, amount: burden === 'both' ? '度外視' : '完成品へ' },
            { label: '月末', qty: `${n(end)}個`, amount: n(res.endMat), solve: true },
          ],
        },
        {
          title: '加工費（換算量）',
          left: [
            { label: '月初', qty: `${n(begin * beginRate)}個`, amount: n(beginConv) },
            { label: '当月投入', qty: `${n(completed - begin * beginRate + loss * lossRate + endEq)}個`, amount: n(inputConv) },
          ],
          right: [
            { label: '完成品', qty: `${n(completed)}個` },
            { label: lossWord.replace('正常', ''), qty: `${n(loss * lossRate)}個`, amount: burden === 'both' ? '度外視' : '完成品へ' },
            { label: '月末', qty: `${n(endEq)}個`, amount: n(res.endConv), solve: true },
          ],
        },
      ],
    },
  }
}

export default c('総合原価計算', [
  { id: 'calc-proc-avg', title: '平均法（正常仕損・減損：度外視法）', generate: (r) => generate(r, 'avg') },
  { id: 'calc-proc-fifo', title: '先入先出法（正常仕損・減損：度外視法）', generate: (r) => generate(r, 'fifo') },
])
