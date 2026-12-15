import { describe, expect, it } from 'vitest'
import { cvp, directVariance, dirOf, inputUnits, overheadVariance, roundTo, salesForMargin, salesForProfit } from './costing'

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
