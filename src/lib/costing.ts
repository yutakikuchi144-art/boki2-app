// 工業簿記（第5問）の計算部分。画面とは切り離し、テストで検算できるようにしてある。
// 差異の符号：「標準 − 実際」。プラスなら有利差異（貸方差異）、マイナスなら不利差異（借方差異）。

export type Dir = 'fav' | 'unfav'

export const dirOf = (v: number): Dir => (v >= 0 ? 'fav' : 'unfav')
export const DIR_LABEL: Record<Dir, string> = { fav: '有利（貸方）', unfav: '不利（借方）' }

/** 小数第 d 位までに四捨五入（浮動小数点の誤差を吸収する） */
export function roundTo(x: number, d = 0): number {
  const k = 10 ** d
  return Math.round((x + Math.sign(x) * Number.EPSILON * Math.abs(x)) * k) / k
}

/** 当月投入量（換算量）＝ 完成品 ＋ 月末仕掛品×進捗度 − 月初仕掛品×進捗度 */
export function inputUnits(completed: number, begin = 0, beginRate = 0, end = 0, endRate = 0): number {
  return roundTo(completed + end * endRate - begin * beginRate, 6)
}

export interface DirectVariance {
  /** 標準消費量（標準作業時間） */
  stdQty: number
  stdCost: number
  actCost: number
  /** 価格差異（労務費なら賃率差異）：(標準価格 − 実際価格) × 実際消費量 */
  price: number
  /** 数量差異（労務費なら時間差異）：(標準消費量 − 実際消費量) × 標準価格 */
  quantity: number
  /** 総差異：標準原価 − 実際原価 */
  total: number
}

/** 直接材料費・直接労務費の差異分析（ボックス図） */
export function directVariance(o: {
  stdPrice: number
  stdQtyPerUnit: number
  units: number
  actPrice: number
  actQty: number
}): DirectVariance {
  const stdQty = roundTo(o.units * o.stdQtyPerUnit, 6)
  const stdCost = roundTo(o.stdPrice * stdQty, 6)
  const actCost = roundTo(o.actPrice * o.actQty, 6)
  const price = roundTo((o.stdPrice - o.actPrice) * o.actQty, 6)
  const quantity = roundTo((stdQty - o.actQty) * o.stdPrice, 6)
  return { stdQty, stdCost, actCost, price, quantity, total: roundTo(stdCost - actCost, 6) }
}

export interface OverheadVariance {
  stdRate: number
  fixedBudget: number
  /** 標準配賦額 ＝ 標準配賦率 × 標準操業度 */
  applied: number
  /** 実際操業度における予算許容額 ＝ 変動費率 × 実際操業度 ＋ 固定費予算 */
  allowed: number
  budget: number
  efficiency: number
  operation: number
  total: number
}

/**
 * 製造間接費の差異分析（公式法変動予算・シュラッター図）。
 * 能率差異は「変動費と固定費の両方」から計算する方法（3分法の一つ）で出す：
 *   予算差異   ＝ 予算許容額 − 実際発生額
 *   能率差異   ＝ 標準配賦率 × (標準操業度 − 実際操業度)
 *   操業度差異 ＝ 固定費率 × (実際操業度 − 基準操業度)
 * 要確認：テキストによっては「能率差異は変動費のみ・操業度差異は標準操業度で計算」する方法もある。
 * 問題文で方法を明示して出題する。
 */
export function overheadVariance(o: {
  varRate: number
  fixedRate: number
  normalHours: number
  stdHours: number
  actHours: number
  actual: number
}): OverheadVariance {
  const stdRate = o.varRate + o.fixedRate
  const fixedBudget = o.fixedRate * o.normalHours
  const applied = roundTo(stdRate * o.stdHours, 6)
  const allowed = roundTo(o.varRate * o.actHours + fixedBudget, 6)
  return {
    stdRate,
    fixedBudget,
    applied,
    allowed,
    budget: roundTo(allowed - o.actual, 6),
    efficiency: roundTo(stdRate * (o.stdHours - o.actHours), 6),
    operation: roundTo(o.fixedRate * (o.actHours - o.normalHours), 6),
    total: roundTo(applied - o.actual, 6),
  }
}

export interface Cvp {
  /** 貢献利益 ＝ 売上高 − 変動費 */
  cm: number
  /** 貢献利益率（%） */
  cmRatio: number
  /** 損益分岐点売上高 ＝ 固定費 ÷ 貢献利益率 */
  bep: number
  /** 営業利益 ＝ 貢献利益 − 固定費 */
  op: number
  /** 安全余裕率（%）＝ (売上高 − 損益分岐点売上高) ÷ 売上高 */
  safety: number
  /** 経営レバレッジ係数 ＝ 貢献利益 ÷ 営業利益 */
  leverage: number
}

/** CVP分析。割合は端数処理前の値を返す（四捨五入は問題側で行う） */
export function cvp(o: { sales: number; variable: number; fixed: number }): Cvp {
  const cm = o.sales - o.variable
  const op = cm - o.fixed
  const bep = (o.fixed * o.sales) / cm
  return {
    cm,
    cmRatio: (cm / o.sales) * 100,
    bep,
    op,
    safety: ((o.sales - bep) / o.sales) * 100,
    leverage: cm / op,
  }
}

/** 目標営業利益（額）を達成する売上高 ＝ (固定費 ＋ 目標利益) ÷ 貢献利益率 */
export function salesForProfit(fixed: number, cmRatioPct: number, profit: number): number {
  return ((fixed + profit) * 100) / cmRatioPct
}

/** 目標売上高営業利益率を達成する売上高 ＝ 固定費 ÷ (貢献利益率 − 目標営業利益率) */
export function salesForMargin(fixed: number, cmRatioPct: number, marginPct: number): number {
  return (fixed * 100) / (cmRatioPct - marginPct)
}
