import { describe, expect, it } from 'vitest'
import { applyVariance, compareCosting, cvp, directCostingPL, directAllocation, directVariance, processCosting, reciprocalSimple, dirOf, inputUnits, overheadVariance, roundTo, salesForMargin, salesForProfit } from './costing'

describe('直接材料費の差異分析（CLAUDE.md の例題）', () => {
  // 標準 @500円×2kg、生産1,000個、実際 @520円×2,150kg
  const v = directVariance({ stdPrice: 500, stdQtyPerUnit: 2, units: 1000, actPrice: 520, actQty: 2150 })

  it('価格差異 43,000円（不利）', () => {
    expect(Math.abs(v.price)).toBe(43000)
    expect(dirOf(v.price)).toBe('unfav')
  })
  it('数量差異 75,000円（不利）', () => {
    expect(Math.abs(v.quantity)).toBe(75000)
    expect(dirOf(v.quantity)).toBe('unfav')
  })
  it('途中の数値と総差異', () => {
    expect(v.stdQty).toBe(2000)
    expect(v.stdCost).toBe(1000000)
    expect(v.actCost).toBe(1118000)
    expect(v.total).toBe(-118000)
    expect(v.price + v.quantity).toBe(v.total)
  })
})

describe('直接労務費の差異分析', () => {
  it('有利差異も正しく出る', () => {
    // 標準賃率 @1,200円×1.5時間、換算量800個 → 標準1,200時間。実際 @1,180円×1,250時間
    const v = directVariance({ stdPrice: 1200, stdQtyPerUnit: 1.5, units: 800, actPrice: 1180, actQty: 1250 })
    expect(v.stdQty).toBe(1200)
    expect(v.price).toBe(25000) // 賃率差異 有利
    expect(v.quantity).toBe(-60000) // 時間差異 不利
    expect(v.total).toBe(-35000)
  })
})

describe('当月投入量（換算量）', () => {
  it('完成品＋月末仕掛品×進捗度−月初仕掛品×進捗度', () => {
    expect(inputUnits(1000, 200, 0.5, 300, 0.4)).toBe(1020)
    expect(inputUnits(1000, 200, 1, 300, 1)).toBe(1100)
  })
})

describe('製造間接費の差異分析（公式法変動予算・3分法）', () => {
  // 変動費率@400、固定費率@600、基準操業度1,000時間（固定費予算600,000円）
  // 標準操業度900時間、実際操業度950時間、実際発生額1,000,000円
  const v = overheadVariance({ varRate: 400, fixedRate: 600, normalHours: 1000, stdHours: 900, actHours: 950, actual: 1000000 })
  it('各差異', () => {
    expect(v.applied).toBe(900000)
    expect(v.allowed).toBe(980000)
    expect(v.budget).toBe(-20000)
    expect(v.efficiency).toBe(-50000)
    expect(v.operation).toBe(-30000)
  })
  it('3つの差異の合計＝総差異', () => {
    expect(v.budget + v.efficiency + v.operation).toBe(v.total)
    expect(v.total).toBe(-100000)
  })
})

describe('CVP分析', () => {
  // 販売単価1,000円、変動費600円/個、固定費800,000円、販売量3,000個
  const c = cvp({ sales: 3000000, variable: 1800000, fixed: 800000 })
  it('貢献利益率・損益分岐点', () => {
    expect(c.cm).toBe(1200000)
    expect(c.cmRatio).toBe(40)
    expect(c.bep).toBe(2000000)
  })
  it('安全余裕率・経営レバレッジ係数', () => {
    expect(roundTo(c.safety, 1)).toBe(33.3)
    expect(c.op).toBe(400000)
    expect(c.leverage).toBe(3)
  })
  it('目標利益・目標利益率を達成する売上高', () => {
    expect(salesForProfit(800000, 40, 400000)).toBe(3000000)
    expect(salesForMargin(800000, 40, 20)).toBe(4000000)
  })
})

describe('roundTo', () => {
  it('四捨五入', () => {
    expect(roundTo(33.35, 1)).toBe(33.4)
    expect(roundTo(3.335, 2)).toBe(3.34)
    expect(roundTo(30.000000000000004, 1)).toBe(30)
  })
})

// ---------- 第2段階の続き：教科書レベルの例題 ----------

describe('総合原価計算（度外視法）', () => {
  // 月初仕掛品200個（50%）材料費100,000・加工費60,000／完成1,000個・正常仕損50個・月末150個（40%）
  const base = {
    begin: 200, beginRate: 0.5, beginMat: 100000, beginConv: 60000,
    completed: 1000, loss: 50, end: 150, endRate: 0.4, scrap: 0,
  }
  it('平均法・完成品のみ負担（終点で発生）', () => {
    const r = processCosting({ ...base, method: 'avg', burden: 'completed', lossRate: 1, inputMat: 500000, inputConv: 606000 })
    // 材料費 600,000 ÷ (1,000+50+150) = @500、加工費 666,000 ÷ (1,000+50+60) = @600
    expect(r.endEq).toBe(60)
    expect(r.endMat).toBe(75000)
    expect(r.endConv).toBe(36000)
    expect(r.endCost).toBe(111000)
    expect(r.completedCost).toBe(1155000)
  })
  it('先入先出法・両者負担（始点で発生）', () => {
    const r = processCosting({ ...base, method: 'fifo', burden: 'both', lossRate: 0, inputMat: 475000, inputConv: 576000 })
    // 材料費 475,000 ÷ (1,000−200+150) = @500、加工費 576,000 ÷ (1,000−100+60) = @600
    expect(r.matDen).toBe(950)
    expect(r.convDen).toBe(960)
    expect(r.endCost).toBe(111000)
    expect(r.completedCost).toBe(1100000)
  })
  it('仕損品評価額：完成品のみ負担なら完成品原価から、両者負担なら材料費から差し引く', () => {
    const only = processCosting({ ...base, method: 'avg', burden: 'completed', lossRate: 1, inputMat: 500000, inputConv: 606000, scrap: 5000 })
    expect(only.endCost).toBe(111000)
    expect(only.completedCost).toBe(1150000)
    // 両者負担・平均法：材料費は (100,000 + 480,000 − 評価額5,000) ÷ 仕損を除く (1,000+150)個 = @500
    const both = processCosting({ ...base, method: 'avg', burden: 'both', lossRate: 0, inputMat: 480000, inputConv: 576000, scrap: 5000 })
    expect(both.matPool).toBe(575000)
    expect(both.matDen).toBe(1150)
    expect(both.convDen).toBe(1060)
    expect(both.endMat).toBe(75000)
    expect(both.endConv).toBe(36000)
    expect(both.completedCost).toBe(1100000)
  })
})

describe('部門別配賦', () => {
  // 製造部門：切削部1,000,000円・組立部800,000円、補助部門：動力部300,000円・修繕部200,000円
  // 動力部の用役：切削50・組立30・修繕20、修繕部の用役：切削40・組立40・動力20
  const d = { p1: 1000000, p2: 800000, s1: 300000, s2: 200000, s1Ratio: [50, 30, 20] as [number, number, number], s2Ratio: [40, 40, 20] as [number, number, number] }
  it('直接配賦法', () => {
    const r = directAllocation(d)
    expect(r.s1ToP).toEqual([187500, 112500])
    expect(r.s2ToP).toEqual([100000, 100000])
    expect(r.p1Total).toBe(1287500)
    expect(r.p2Total).toBe(1012500)
  })
  it('相互配賦法（簡便法）', () => {
    const r = reciprocalSimple(d)
    expect(r.s1ToS2).toBe(60000)
    expect(r.s2ToS1).toBe(40000)
    expect(r.second).toEqual([55000, 45000])
    expect(r.p1Total).toBe(1285000)
    expect(r.p2Total).toBe(1015000)
    expect(r.p1Total + r.p2Total).toBe(2300000)
  })
})

describe('製造間接費の配賦差異（予定配賦）', () => {
  it('固定予算', () => {
    // 年間予算12,000,000円・年間基準操業度24,000時間、当月実際1,900時間・実際発生額980,000円
    const r = applyVariance({ kind: 'fixed', annualBudget: 12000000, annualHours: 24000, actHours: 1900, actual: 980000 })
    expect(r.rate).toBe(500)
    expect(r.applied).toBe(950000)
    expect(r.total).toBe(-30000)
    expect(r.budget).toBe(20000)
    expect(r.operation).toBe(-50000)
  })
  it('公式法変動予算', () => {
    // 変動費率@200、年間固定費予算7,200,000円・年間基準操業度24,000時間、当月実際1,900時間・990,000円
    const r = applyVariance({ kind: 'formula', varRate: 200, annualFixed: 7200000, annualHours: 24000, actHours: 1900, actual: 990000 })
    expect(r.rate).toBe(500)
    expect(r.allowed).toBe(980000)
    expect(r.budget).toBe(-10000)
    expect(r.operation).toBe(-30000)
    expect(r.total).toBe(-40000)
  })
})

describe('直接原価計算と全部原価計算', () => {
  // 販売単価2,500円、変動製造原価@800、変動販売費@100、固定製造間接費1,000,000円、固定販売費等300,000円
  // 期首製品100個（固定製造間接費@900）、当期生産1,000個、販売950個（先入先出法）
  const o = { price: 2500, varMfg: 800, varSell: 100, fixedMfg: 1000000, fixedSell: 300000, beginQty: 100, beginFixedUnit: 900, produced: 1000, sold: 950 }
  const r = compareCosting(o)
  it('直接原価計算の営業利益', () => {
    expect(r.cm).toBe(1520000)
    expect(r.directOp).toBe(220000)
  })
  it('全部原価計算の営業利益と差の内訳', () => {
    expect(r.endQty).toBe(150)
    expect(r.endFixed).toBe(150000)
    expect(r.beginFixed).toBe(90000)
    expect(r.fullOp).toBe(280000)
    expect(r.diff).toBe(60000)
  })
  it('全部原価計算の損益計算書を1から作っても同じ営業利益になる', () => {
    const sales = o.price * o.sold
    const beginCost = o.beginQty * (o.varMfg + o.beginFixedUnit)
    const cogs = beginCost + (o.sold - o.beginQty) * (o.varMfg + o.fixedMfg / o.produced)
    const op = sales - cogs - o.varSell * o.sold - o.fixedSell
    expect(op).toBe(r.fullOp)
  })
})

describe('直接原価計算の損益計算書（期首製品の単価が違う・先入先出法）', () => {
  // 販売単価2,000円、販売1,000個、期首製品100個（変動製造原価@900）、当期生産1,100個（@1,000）、
  // 変動販売費@100、固定製造間接費300,000円、固定販売費及び一般管理費200,000円
  const r = directCostingPL({
    price: 2000, varMfg: 1000, varSell: 100, fixedMfg: 300000, fixedSell: 200000,
    beginQty: 100, beginFixedUnit: 0, beginVarUnit: 900, produced: 1100, sold: 1000,
  })
  it('段階利益', () => {
    expect(r.sales).toBe(2000000)
    expect(r.varCogs).toBe(990000) // 100個 × 900 ＋ 900個 × 1,000
    expect(r.mfgMargin).toBe(1010000)
    expect(r.cm).toBe(910000)
    expect(r.op).toBe(410000)
    expect(r.endQty).toBe(200)
    expect(r.endInv).toBe(200000)
  })
})

describe('固定費調整（全部原価計算 → 直接原価計算）', () => {
  // 全部原価計算の営業利益から、期末製品の固定製造間接費を引き、期首製品の分を足すと直接原価計算の営業利益
  const o = { price: 2000, varMfg: 800, varSell: 100, fixedMfg: 600000, fixedSell: 300000, beginQty: 100, beginFixedUnit: 450, produced: 1200, sold: 1000 }
  const r = compareCosting(o)
  it('直接原価計算の営業利益に戻る', () => {
    expect(r.fixedUnit).toBe(500)
    expect(r.endFixed).toBe(150000) // 300個 × 500
    expect(r.beginFixed).toBe(45000)
    expect(r.fullOp - r.endFixed + r.beginFixed).toBe(r.directOp)
    expect(r.directOp).toBe(200000) // (2,000 − 800 − 100) × 1,000 − 600,000 − 300,000
  })
})
