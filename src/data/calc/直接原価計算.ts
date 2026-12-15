import { compareCosting, type CostingCompareInput } from '../../lib/costing'
import type { Rng } from '../../lib/rng'
import { c, n, nonZero, y, type CalcField, type CalcProblem } from './types'

const DIFF_LABELS: [string, string] = ['全部原価計算の方が大きい', '直接原価計算の方が大きい']

function setup(r: Rng): CostingCompareInput {
  for (;;) {
    const produced = r.int(8, 30) * 100
    const fixedUnit = r.int(6, 20) * 50
    const beginQty = r.bool() ? r.int(1, 3) * 100 : 0
    const beginFixedUnit = beginQty ? fixedUnit + nonZero(r, -4, 4) * 10 : 0
    const endQty = r.int(1, 3) * 100
    const o: CostingCompareInput = {
      price: r.int(15, 40) * 100,
      varMfg: r.int(8, 20) * 50,
      varSell: r.int(1, 4) * 50,
      fixedMfg: fixedUnit * produced,
      fixedSell: r.int(30, 150) * 10000,
      beginQty,
      beginFixedUnit,
      produced,
      sold: produced + beginQty - endQty,
    }
    const res = compareCosting(o)
    if (res.directOp > 0 && res.fullOp > 0 && res.diff !== 0) return o
  }
}

function generate(r: Rng): CalcProblem {
  const o = setup(r)
  const res = compareCosting(o)
  const sales = o.price * o.sold
  const varSellTotal = o.varSell * o.sold
  const fullCogs = sales - varSellTotal - o.fixedSell - res.fullOp
  const hasBegin = o.beginQty > 0
  const diffDir = res.diff > 0 ? 'fav' : 'unfav'
  const fields: CalcField[] = [
    { id: 'endQty', label: '期末製品の数量', unit: '個', answer: res.endQty },
    { id: 'cm', label: '直接原価計算の貢献利益', unit: '円', answer: res.cm },
    { id: 'directOp', label: '直接原価計算の営業利益', unit: '円', answer: res.directOp, final: true },
    ...(res.endQty > 0 ? [{ id: 'endFixed', label: '期末製品に含まれる固定製造間接費（全部原価計算）', unit: '円' as const, answer: res.endFixed }] : []),
    ...(hasBegin ? [{ id: 'beginFixed', label: '期首製品に含まれる固定製造間接費（全部原価計算）', unit: '円' as const, answer: res.beginFixed }] : []),
    { id: 'fullOp', label: '全部原価計算の営業利益', unit: '円', answer: res.fullOp, final: true },
    { id: 'diff', label: '営業利益の差', unit: '円', answer: Math.abs(res.diff), dir: diffDir, dirLabels: DIFF_LABELS, final: true },
  ]
  return {
    text:
      '次の資料にもとづき、直接原価計算と全部原価計算のそれぞれで当期の営業利益を求め、その差がどこから生じるかを、期首・期末の製品に含まれる固定製造間接費で説明しなさい。製品の払出しは先入先出法による。期首・期末に仕掛品はない。',
    table: [
      ['販売単価', `@${y(o.price)}`],
      ['製品1個あたりの変動製造原価', `@${y(o.varMfg)}`],
      ['製品1個あたりの変動販売費', `@${y(o.varSell)}`],
      ['固定製造間接費（当期）', y(o.fixedMfg)],
      ['固定販売費及び一般管理費', y(o.fixedSell)],
      ['期首製品', hasBegin ? `${n(o.beginQty)}個（1個あたり変動製造原価 @${n(o.varMfg)}円・固定製造間接費 @${n(o.beginFixedUnit)}円）` : 'なし'],
      ['当期生産量', `${n(o.produced)}個`],
      ['当期販売量', `${n(o.sold)}個`],
    ],
    rounding: '割り切れる数値になっています。',
    fields,
    hints: [
      '期末製品 ＝ 期首製品 ＋ 当期生産 − 当期販売。直接原価計算では固定製造間接費を全額その期の費用にする。',
      '全部原価計算では固定製造間接費を製品原価に含める（当期の1個あたり ＝ 固定製造間接費 ÷ 生産量）。期末製品に入った分は翌期へ繰り越され、期首製品に入っていた分は当期の費用になる。',
    ],
    why:
      '2つの方法の違いは、固定製造間接費を「いつ費用にするか」だけ。直接原価計算では発生した期に全額を費用にするが、全部原価計算では製品原価に含めるので、売れた分だけが売上原価になる。' +
      'そのため、期末製品に含まれる固定製造間接費の分だけ全部原価計算の費用が少なく（利益が大きく）なり、期首製品に含まれて前期から繰り越された分だけ費用が多く（利益が小さく）なる。' +
      '全部原価計算の営業利益 ＝ 直接原価計算の営業利益 ＋ 期末製品の固定製造間接費 − 期首製品の固定製造間接費。',
    calc: [
      `期末製品：${n(o.beginQty)} ＋ ${n(o.produced)} − ${n(o.sold)} ＝ ${n(res.endQty)}個`,
      `貢献利益：(@${n(o.price)} − @${n(o.varMfg)} − @${n(o.varSell)}) × ${n(o.sold)}個 ＝ ${y(res.cm)}`,
      `直接原価計算の営業利益：${n(res.cm)} − ${n(o.fixedMfg)} − ${n(o.fixedSell)} ＝ ${y(res.directOp)}`,
      `当期の固定製造間接費（1個あたり）：${n(o.fixedMfg)} ÷ ${n(o.produced)}個 ＝ @${n(res.fixedUnit)}`,
      `期末製品の固定製造間接費：${n(res.endQty)}個 × @${n(res.fixedUnit)} ＝ ${y(res.endFixed)}`,
      `期首製品の固定製造間接費：${n(o.beginQty)}個 × @${n(o.beginFixedUnit)} ＝ ${y(res.beginFixed)}`,
      `全部原価計算の営業利益：${n(res.directOp)} ＋ ${n(res.endFixed)} − ${n(res.beginFixed)} ＝ ${y(res.fullOp)}`,
      `差：${n(res.fullOp)} − ${n(res.directOp)} ＝ ${res.diff < 0 ? '−' : ''}${y(Math.abs(res.diff))} → ${DIFF_LABELS[res.diff > 0 ? 0 : 1]}`,
      `確認（全部原価計算の損益計算書）：売上高 ${n(sales)} − 売上原価 ${n(fullCogs)} − 販売費等 ${n(varSellTotal + o.fixedSell)} ＝ ${y(res.fullOp)}`,
    ],
    formulas: [
      '直接原価計算：営業利益 ＝ 貢献利益 − 固定費（固定製造間接費 ＋ 固定販売費及び一般管理費）',
      '全部原価計算の営業利益 ＝ 直接原価計算の営業利益 ＋ 期末製品の固定製造間接費 − 期首製品の固定製造間接費',
      '生産量 ＞ 販売量（在庫が増える）なら全部原価計算の方が利益が大きくなりやすい',
    ],
    figure: {
      kind: 'table',
      head: ['', '直接原価計算', '全部原価計算'],
      rows: [
        ['売上高', n(sales), n(sales)],
        ['変動売上原価', n(o.varMfg * o.sold), ''],
        ['売上原価（固定費を含む）', '', n(fullCogs)],
        ['変動販売費', n(varSellTotal), n(varSellTotal)],
        ['固定製造間接費', n(o.fixedMfg), '製品原価に含む'],
        ['固定販売費及び一般管理費', n(o.fixedSell), n(o.fixedSell)],
        ['営業利益', n(res.directOp), n(res.fullOp)],
        ['差：期末製品の固定製造間接費', '', `＋${n(res.endFixed)}`],
        ['差：期首製品の固定製造間接費', '', `−${n(res.beginFixed)}`],
      ],
      strong: [6],
    },
  }
}

export default c('直接原価計算', [{ id: 'calc-dc-diff', title: '直接原価計算と全部原価計算の営業利益の差', generate }])
