import { cvp, roundTo, salesForMargin, salesForProfit } from '../../lib/costing'
import { c, n, y } from './types'

const ROUNDING = '安全余裕率は％の小数第2位を四捨五入して小数第1位まで、経営レバレッジ係数は小数第3位を四捨五入して小数第2位まで答える。それ以外は割り切れる。'

const WHY =
  'CVP分析は、売上高（V）・原価（C）・利益（P）の関係を見る方法。原価を売上に比例する変動費と、売上に関係なく一定の固定費に分けると、' +
  '売上高 − 変動費 ＝ 貢献利益 で、貢献利益で固定費を回収しきった残りが営業利益になる。' +
  '売上高に占める貢献利益の割合（貢献利益率）は売上高が変わっても一定なので、「固定費 ÷ 貢献利益率」で利益がちょうど0になる売上高（損益分岐点）が求まる。' +
  '安全余裕率は今の売上高が損益分岐点からどれだけ離れているか（何％売上が落ちても赤字にならないか）、経営レバレッジ係数は売上高が1％変わると営業利益が何％変わるかを表し、安全余裕率の逆数になる。'

const FORMULAS = [
  '貢献利益 ＝ 売上高 − 変動費、貢献利益率 ＝ 貢献利益 ÷ 売上高',
  '損益分岐点売上高 ＝ 固定費 ÷ 貢献利益率',
  '目標営業利益を達成する売上高 ＝ (固定費 ＋ 目標営業利益) ÷ 貢献利益率',
  '目標売上高営業利益率を達成する売上高 ＝ 固定費 ÷ (貢献利益率 − 目標営業利益率)',
  '安全余裕率 ＝ (売上高 − 損益分岐点売上高) ÷ 売上高 × 100',
  '経営レバレッジ係数 ＝ 貢献利益 ÷ 営業利益（＝ 1 ÷ 安全余裕率）',
]

export default c('CVP分析', [
  {
    id: 'calc-cvp-unit',
    title: '損益分岐点・目標利益・安全余裕率（単価から）',
    generate: (r) => {
      const price = r.pick([800, 1000, 1200, 1500, 2000, 2400, 3000])
      const cmPct = r.pick([20, 25, 30, 40, 50, 60])
      const cmUnit = (price * cmPct) / 100
      const varUnit = price - cmUnit
      const qty = r.int(20, 80) * 100
      // 安全余裕率がきれいな値になるよう、損益分岐点の販売量から固定費を決める
      const safetyPct = r.pick([20, 25, 30, 40, 50])
      const bepUnits = (qty * (100 - safetyPct)) / 100
      const fixed = cmUnit * bepUnits
      const profitUnits = r.int(5, 30) * 100
      const target = cmUnit * profitUnits
      const sales = price * qty
      const k = cvp({ sales, variable: varUnit * qty, fixed })
      const targetSales = salesForProfit(fixed, cmPct, target)
      return {
        text: '次の資料にもとづき、CVP分析の各数値を求めなさい。',
        table: [
          ['販売単価', `@${y(price)}`],
          ['製品1個あたりの変動費', `@${y(varUnit)}`],
          ['固定費（年間）', y(fixed)],
          ['当期の販売量', `${n(qty)}個`],
          ['目標営業利益', y(target)],
        ],
        rounding: ROUNDING,
        fields: [
          { id: 'cmRatio', label: '貢献利益率', unit: '%', answer: k.cmRatio },
          { id: 'bepUnits', label: '損益分岐点の販売量', unit: '個', answer: bepUnits, final: true },
          { id: 'bep', label: '損益分岐点売上高', unit: '円', answer: k.bep, final: true },
          { id: 'target', label: '目標営業利益を達成する売上高', unit: '円', answer: targetSales, final: true },
          { id: 'safety', label: '当期の安全余裕率', unit: '%', answer: roundTo(k.safety, 1), decimals: 1, final: true },
          { id: 'op', label: '当期の営業利益', unit: '円', answer: k.op },
          { id: 'leverage', label: '当期の経営レバレッジ係数', unit: '倍', answer: roundTo(k.leverage, 2), decimals: 2, final: true },
        ],
        hints: [
          '1個あたり貢献利益 ＝ 販売単価 − 1個あたり変動費。貢献利益率 ＝ 1個あたり貢献利益 ÷ 販売単価。',
          '損益分岐点では「貢献利益 ＝ 固定費」。販売量なら 固定費 ÷ 1個あたり貢献利益、売上高なら 固定費 ÷ 貢献利益率。',
        ],
        why: WHY,
        calc: [
          `1個あたり貢献利益：${n(price)} − ${n(varUnit)} ＝ ${y(cmUnit)}`,
          `貢献利益率：${n(cmUnit)} ÷ ${n(price)} ＝ ${cmPct}%`,
          `損益分岐点の販売量：${n(fixed)} ÷ ${n(cmUnit)} ＝ ${n(bepUnits)}個`,
          `損益分岐点売上高：${n(fixed)} ÷ ${cmPct}% ＝ ${y(k.bep)}（＝ ${n(bepUnits)}個 × @${n(price)}）`,
          `目標営業利益を達成する売上高：(${n(fixed)} ＋ ${n(target)}) ÷ ${cmPct}% ＝ ${y(targetSales)}`,
          `当期の売上高：@${n(price)} × ${n(qty)}個 ＝ ${y(sales)}`,
          `安全余裕率：(${n(sales)} − ${n(k.bep)}) ÷ ${n(sales)} × 100 ＝ ${n(roundTo(k.safety, 4))}% → ${roundTo(k.safety, 1)}%`,
          `営業利益：貢献利益 ${n(k.cm)} − 固定費 ${n(fixed)} ＝ ${y(k.op)}`,
          `経営レバレッジ係数：${n(k.cm)} ÷ ${n(k.op)} ＝ ${n(roundTo(k.leverage, 4))} → ${roundTo(k.leverage, 2)}倍`,
        ],
        formulas: FORMULAS,
        figure: { kind: 'cvp', sales, fixed, cmRatio: cmPct, bep: k.bep, target: targetSales },
      }
    },
  },
  {
    id: 'calc-cvp-pl',
    title: '直接原価計算の損益計算書から（目標利益率）',
    generate: (r) => {
      const cmPct = r.pick([30, 40, 50, 60])
      const safetyPct = r.pick([20, 25, 40, 50])
      const bep = r.int(1, 5) * 1200000
      const sales = (bep * 100) / (100 - safetyPct)
      const fixed = (bep * cmPct) / 100
      const variable = (sales * (100 - cmPct)) / 100
      const varMfg = Math.round((variable * r.pick([0.7, 0.75, 0.8, 0.9])) / 1000) * 1000
      const fixedMfg = Math.round((fixed * r.pick([0.5, 0.6, 0.7])) / 1000) * 1000
      const marginPct = cmPct - r.pick(cmPct > 30 ? [10, 20] : [10])
      const k = cvp({ sales, variable, fixed })
      const targetSales = salesForMargin(fixed, cmPct, marginPct)
      return {
        text: '次の直接原価計算方式の損益計算書（当期）にもとづき、CVP分析の各数値を求めなさい。販売単価・単位あたり変動費・固定費は来期も変わらないものとする。',
        table: [
          ['売上高', y(sales)],
          ['変動売上原価', y(varMfg)],
          ['変動販売費', y(variable - varMfg)],
          ['固定製造原価', y(fixedMfg)],
          ['固定販売費及び一般管理費', y(fixed - fixedMfg)],
          ['目標売上高営業利益率', `${marginPct}%`],
        ],
        rounding: ROUNDING,
        fields: [
          { id: 'cm', label: '当期の貢献利益', unit: '円', answer: k.cm },
          { id: 'cmRatio', label: '貢献利益率', unit: '%', answer: k.cmRatio },
          { id: 'bep', label: '損益分岐点売上高', unit: '円', answer: k.bep, final: true },
          { id: 'target', label: `売上高営業利益率${marginPct}%を達成する売上高`, unit: '円', answer: targetSales, final: true },
          { id: 'safety', label: '当期の安全余裕率', unit: '%', answer: roundTo(k.safety, 1), decimals: 1, final: true },
          { id: 'leverage', label: '当期の経営レバレッジ係数', unit: '倍', answer: roundTo(k.leverage, 2), decimals: 2, final: true },
        ],
        hints: [
          '変動費は「変動売上原価 ＋ 変動販売費」、固定費は「固定製造原価 ＋ 固定販売費及び一般管理費」。',
          `目標の売上高を S とすると、S × 貢献利益率 − 固定費 ＝ S × ${marginPct}%。これを S について解く。`,
        ],
        why: WHY,
        calc: [
          `変動費：${n(varMfg)} ＋ ${n(variable - varMfg)} ＝ ${y(variable)}`,
          `固定費：${n(fixedMfg)} ＋ ${n(fixed - fixedMfg)} ＝ ${y(fixed)}`,
          `貢献利益：${n(sales)} − ${n(variable)} ＝ ${y(k.cm)}`,
          `貢献利益率：${n(k.cm)} ÷ ${n(sales)} ＝ ${cmPct}%`,
          `損益分岐点売上高：${n(fixed)} ÷ ${cmPct}% ＝ ${y(k.bep)}`,
          `目標売上高：S × ${cmPct}% − ${n(fixed)} ＝ S × ${marginPct}% より、S ＝ ${n(fixed)} ÷ (${cmPct}% − ${marginPct}%) ＝ ${y(targetSales)}`,
          `安全余裕率：(${n(sales)} − ${n(k.bep)}) ÷ ${n(sales)} × 100 ＝ ${n(roundTo(k.safety, 4))}% → ${roundTo(k.safety, 1)}%`,
          `営業利益：${n(k.cm)} − ${n(fixed)} ＝ ${y(k.op)}`,
          `経営レバレッジ係数：${n(k.cm)} ÷ ${n(k.op)} ＝ ${n(roundTo(k.leverage, 4))} → ${roundTo(k.leverage, 2)}倍`,
        ],
        formulas: FORMULAS,
        figure: { kind: 'cvp', sales, fixed, cmRatio: cmPct, bep: k.bep, target: targetSales },
      }
    },
  },
])
