import { compareCosting, directCostingPL, type CostingCompareInput } from '../../lib/costing'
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

/** 固定費調整：全部原価計算の営業利益から直接原価計算の営業利益を求める */
function generateAdjust(r: Rng): CalcProblem {
  let o = setup(r)
  // 期首製品があり、期首と期末の両方を調整する形にする
  while (o.beginQty === 0) o = setup(r)
  const res = compareCosting(o)
  return {
    text:
      '当社は外部報告用に全部原価計算で損益計算書を作っている。経営管理のため、固定費調整によって直接原価計算の営業利益を求めなさい。製品の払出しは先入先出法による。期首・期末に仕掛品はない。',
    table: [
      ['全部原価計算の営業利益', y(res.fullOp)],
      ['固定製造間接費（当期）', y(o.fixedMfg)],
      ['期首製品', `${n(o.beginQty)}個（1個あたり固定製造間接費 @${n(o.beginFixedUnit)}円）`],
      ['当期生産量', `${n(o.produced)}個`],
      ['当期販売量', `${n(o.sold)}個`],
    ],
    rounding: '割り切れる数値になっています。',
    fields: [
      { id: 'fixedUnit', label: '当期の固定製造間接費（1個あたり）', unit: '円', answer: res.fixedUnit },
      { id: 'endFixed', label: '期末製品に含まれる固定製造間接費', unit: '円', answer: res.endFixed },
      { id: 'beginFixed', label: '期首製品に含まれる固定製造間接費', unit: '円', answer: res.beginFixed },
      { id: 'directOp', label: '直接原価計算の営業利益', unit: '円', answer: res.directOp, final: true },
    ],
    hints: [
      '期末製品 ＝ 期首製品 ＋ 当期生産 − 当期販売。期末製品は当期に作った分（先入先出法）なので、当期の1個あたりの固定製造間接費で評価する。',
      '全部原価計算では、期末製品の固定製造間接費は翌期に繰り越され（費用にならない）、期首製品の分は当期の費用になっている。直接原価計算に直すには、この2つを逆向きに調整する。',
    ],
    why:
      '全部原価計算と直接原価計算の営業利益の差は、固定製造間接費のうち在庫（期首・期末の製品）に含まれている分だけ。' +
      '全部原価計算では期末製品に入った固定製造間接費が当期の費用から外れているので、直接原価計算に直すにはそれを引く（費用に戻す）。期首製品に入っていた分は全部原価計算では当期の費用になっているが、直接原価計算では前期に費用にしたので、足し戻す。',
    calc: [
      `期末製品：${n(o.beginQty)} ＋ ${n(o.produced)} − ${n(o.sold)} ＝ ${n(res.endQty)}個`,
      `当期の固定製造間接費（1個あたり）：${n(o.fixedMfg)} ÷ ${n(o.produced)}個 ＝ @${n(res.fixedUnit)}`,
      `期末製品の固定製造間接費：${n(res.endQty)}個 × @${n(res.fixedUnit)} ＝ ${y(res.endFixed)}`,
      `期首製品の固定製造間接費：${n(o.beginQty)}個 × @${n(o.beginFixedUnit)} ＝ ${y(res.beginFixed)}`,
      `直接原価計算の営業利益：${n(res.fullOp)} − ${n(res.endFixed)} ＋ ${n(res.beginFixed)} ＝ ${y(res.directOp)}`,
    ],
    formulas: [
      '直接原価計算の営業利益 ＝ 全部原価計算の営業利益 − 期末製品の固定製造間接費 ＋ 期首製品の固定製造間接費',
      '（逆向き）全部原価計算の営業利益 ＝ 直接原価計算の営業利益 ＋ 期末製品の固定製造間接費 − 期首製品の固定製造間接費',
    ],
    figure: {
      kind: 'table',
      head: ['固定費調整', '金額'],
      rows: [
        ['全部原価計算の営業利益', n(res.fullOp)],
        ['− 期末製品の固定製造間接費', `−${n(res.endFixed)}`],
        ['＋ 期首製品の固定製造間接費', `＋${n(res.beginFixed)}`],
        ['直接原価計算の営業利益', n(res.directOp)],
      ],
      strong: [3],
    },
  }
}

/** 直接原価計算の損益計算書：段階利益（期首製品の変動製造原価が当期と違う） */
function generatePL(r: Rng): CalcProblem {
  for (;;) {
    const o = setup(r)
    if (o.beginQty === 0 || o.sold < o.beginQty) continue
    const beginVarUnit = o.varMfg + nonZero(r, -4, 4) * 10
    const p = directCostingPL({ ...o, beginVarUnit })
    if (p.op <= 0) continue
    return {
      text:
        '次の資料にもとづき、直接原価計算による損益計算書を作成し、各段階の利益を答えなさい。製品の払出しは先入先出法による。期首・期末に仕掛品はない。',
      table: [
        ['販売単価', `@${y(o.price)}`],
        ['期首製品', `${n(o.beginQty)}個（1個あたり変動製造原価 @${n(beginVarUnit)}円）`],
        ['当期生産量', `${n(o.produced)}個（1個あたり変動製造原価 @${n(o.varMfg)}円）`],
        ['当期販売量', `${n(o.sold)}個`],
        ['製品1個あたりの変動販売費', `@${y(o.varSell)}`],
        ['固定製造間接費（当期）', y(o.fixedMfg)],
        ['固定販売費及び一般管理費', y(o.fixedSell)],
      ],
      rounding: '割り切れる数値になっています。',
      fields: [
        { id: 'sales', label: '売上高', unit: '円', answer: p.sales },
        { id: 'varCogs', label: '変動売上原価', unit: '円', answer: p.varCogs },
        { id: 'mfgMargin', label: '変動製造マージン', unit: '円', answer: p.mfgMargin },
        { id: 'cm', label: '貢献利益', unit: '円', answer: p.cm, final: true },
        { id: 'op', label: '営業利益', unit: '円', answer: p.op, final: true },
        { id: 'endInv', label: '期末製品棚卸高（直接原価計算）', unit: '円', answer: p.endInv, final: true },
      ],
      hints: [
        '先入先出法：売れた製品は、まず期首製品から、残りが当期に作った製品。変動売上原価は単価の違う2つの部分の合計。',
        '売上高 − 変動売上原価 ＝ 変動製造マージン、そこから変動販売費を引くと貢献利益、さらに固定費（固定製造間接費と固定販売費及び一般管理費）を全額引くと営業利益。',
      ],
      why:
        '直接原価計算では、費用を売上に比例する変動費と、売上に関係なく一定の固定費に分ける。売上原価には変動製造原価だけを入れ、固定製造間接費はその期の費用として全額差し引く。' +
        'こうすると、売上が1単位増えたときに増える利益（貢献利益）が見えるので、CVP分析などの意思決定に使いやすい。期末製品も変動製造原価だけで評価する。',
      calc: [
        `売上高：@${n(o.price)} × ${n(o.sold)}個 ＝ ${y(p.sales)}`,
        `変動売上原価：期首 ${n(o.beginQty)}個 × @${n(beginVarUnit)} ＋ 当期分 ${n(o.sold - o.beginQty)}個 × @${n(o.varMfg)} ＝ ${y(p.varCogs)}`,
        `変動製造マージン：${n(p.sales)} − ${n(p.varCogs)} ＝ ${y(p.mfgMargin)}`,
        `貢献利益：${n(p.mfgMargin)} − 変動販売費 ${n(p.varSellTotal)}（@${n(o.varSell)} × ${n(o.sold)}個） ＝ ${y(p.cm)}`,
        `営業利益：${n(p.cm)} − 固定費 ${n(p.fixedTotal)}（${n(o.fixedMfg)} ＋ ${n(o.fixedSell)}） ＝ ${y(p.op)}`,
        `期末製品：${n(p.endQty)}個 × @${n(o.varMfg)} ＝ ${y(p.endInv)}`,
      ],
      formulas: [
        '売上高 − 変動売上原価 ＝ 変動製造マージン',
        '変動製造マージン − 変動販売費 ＝ 貢献利益',
        '貢献利益 − 固定費（固定製造間接費 ＋ 固定販売費及び一般管理費）＝ 営業利益',
      ],
      figure: {
        kind: 'table',
        head: ['直接原価計算の損益計算書', '金額'],
        rows: [
          ['売上高', n(p.sales)],
          ['変動売上原価', n(p.varCogs)],
          ['変動製造マージン', n(p.mfgMargin)],
          ['変動販売費', n(p.varSellTotal)],
          ['貢献利益', n(p.cm)],
          ['固定製造間接費', n(o.fixedMfg)],
          ['固定販売費及び一般管理費', n(o.fixedSell)],
          ['営業利益', n(p.op)],
        ],
        strong: [4, 7],
      },
    }
  }
}

export default c('直接原価計算', [
  { id: 'calc-dc-diff', title: '直接原価計算と全部原価計算の営業利益の差', generate },
  { id: 'calc-dc-adjust', title: '固定費調整（全部原価計算 → 直接原価計算）', generate: generateAdjust },
  { id: 'calc-dc-pl', title: '直接原価計算の損益計算書（段階利益）', generate: generatePL },
])
