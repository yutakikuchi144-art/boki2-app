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

// ---------- 総合原価計算 ----------

export interface ProcessInput {
  method: 'avg' | 'fifo'
  /** 正常仕損費（減損費）の負担：完成品のみ／完成品と月末仕掛品の両者 */
  burden: 'completed' | 'both'
  begin: number
  beginRate: number
  beginMat: number
  beginConv: number
  inputMat: number
  inputConv: number
  completed: number
  /** 正常仕損（減損）の数量と発生点（0＝始点、1＝終点） */
  loss: number
  lossRate: number
  end: number
  endRate: number
  /** 仕損品の評価額（減損なら0） */
  scrap: number
}

export interface ProcessResult {
  /** 月末仕掛品の加工費換算量 */
  endEq: number
  endMat: number
  endConv: number
  endCost: number
  completedCost: number
  /** 按分に使う分母（材料費・加工費） */
  matDen: number
  convDen: number
  matPool: number
  convPool: number
}

/**
 * 単純総合原価計算（材料は始点投入）。正常仕損・減損は度外視法。
 * - 完成品のみ負担：仕損の数量を分母に含めて月末仕掛品原価を計算し、残りを完成品原価とする
 *   （仕損品評価額は完成品原価から差し引く）
 * - 両者負担：仕損の数量を分母から除いて按分する（仕損品評価額は当月の材料費から差し引いてから按分）
 * 要確認：仕損品評価額の差し引き方（両者負担のとき材料費から控除）はテキストの設例で確認すること。
 */
export function processCosting(o: ProcessInput): ProcessResult {
  const endEq = roundTo(o.end * o.endRate, 6)
  const lossM = o.burden === 'completed' ? o.loss : 0
  const lossC = o.burden === 'completed' ? roundTo(o.loss * o.lossRate, 6) : 0
  const scrapInPool = o.burden === 'both' ? o.scrap : 0
  let matPool: number, convPool: number, matDen: number, convDen: number
  if (o.method === 'avg') {
    matPool = o.beginMat + o.inputMat - scrapInPool
    convPool = o.beginConv + o.inputConv
    matDen = o.completed + lossM + o.end
    convDen = roundTo(o.completed + lossC + endEq, 6)
  } else {
    matPool = o.inputMat - scrapInPool
    convPool = o.inputConv
    matDen = o.completed - o.begin + lossM + o.end
    convDen = roundTo(o.completed - o.begin * o.beginRate + lossC + endEq, 6)
  }
  const endMat = roundTo((matPool * o.end) / matDen, 6)
  const endConv = roundTo((convPool * endEq) / convDen, 6)
  const endCost = roundTo(endMat + endConv, 6)
  const completedCost = roundTo(o.beginMat + o.beginConv + o.inputMat + o.inputConv - o.scrap - endCost, 6)
  return { endEq, endMat, endConv, endCost, completedCost, matDen, convDen, matPool, convPool }
}

// ---------- 部門別配賦 ----------

/**
 * 補助部門費の配賦。製造部門2つ（P1・P2）、補助部門2つ（S1・S2）。
 * s1Ratio：S1 の用役を [P1, P2, S2] がどれだけ使ったか
 * s2Ratio：S2 の用役を [P1, P2, S1] がどれだけ使ったか
 */
export interface DeptInput {
  p1: number
  p2: number
  s1: number
  s2: number
  s1Ratio: [number, number, number]
  s2Ratio: [number, number, number]
}

export interface DeptResult {
  /** S1 → P1, P2 */
  s1ToP: [number, number]
  /** S2 → P1, P2 */
  s2ToP: [number, number]
  p1Total: number
  p2Total: number
  /** 相互配賦法のみ：第1次配賦で S1 → S2、S2 → S1 */
  s1ToS2?: number
  s2ToS1?: number
  /** 相互配賦法のみ：第2次配賦で P1, P2 へ配賦する額 */
  second?: [number, number]
}

const share = (amount: number, part: number, whole: number) => roundTo((amount * part) / whole, 6)

/** 直接配賦法：補助部門どうしのやりとりは無視し、製造部門の使用割合だけで配賦する */
export function directAllocation(o: DeptInput): DeptResult {
  const [a1, a2] = o.s1Ratio
  const [b1, b2] = o.s2Ratio
  const s1ToP: [number, number] = [share(o.s1, a1, a1 + a2), share(o.s1, a2, a1 + a2)]
  const s2ToP: [number, number] = [share(o.s2, b1, b1 + b2), share(o.s2, b2, b1 + b2)]
  return { s1ToP, s2ToP, p1Total: o.p1 + s1ToP[0] + s2ToP[0], p2Total: o.p2 + s1ToP[1] + s2ToP[1] }
}

/**
 * 相互配賦法（簡便法）：
 * 第1次配賦は補助部門どうしも含めて使用割合で配賦し、
 * 第2次配賦では第1次で他の補助部門から受け取った額だけを直接配賦法で製造部門へ配賦する。
 */
export function reciprocalSimple(o: DeptInput): DeptResult {
  const [a1, a2, a3] = o.s1Ratio
  const [b1, b2, b3] = o.s2Ratio
  const sa = a1 + a2 + a3
  const sb = b1 + b2 + b3
  const s1ToS2 = share(o.s1, a3, sa)
  const s2ToS1 = share(o.s2, b3, sb)
  // 第2次：S1 に来た s2ToS1 は S1 の割合で、S2 に来た s1ToS2 は S2 の割合で配賦
  const second: [number, number] = [
    roundTo(share(s2ToS1, a1, a1 + a2) + share(s1ToS2, b1, b1 + b2), 6),
    roundTo(share(s2ToS1, a2, a1 + a2) + share(s1ToS2, b2, b1 + b2), 6),
  ]
  const s1ToP: [number, number] = [share(o.s1, a1, sa), share(o.s1, a2, sa)]
  const s2ToP: [number, number] = [share(o.s2, b1, sb), share(o.s2, b2, sb)]
  return {
    s1ToP,
    s2ToP,
    s1ToS2,
    s2ToS1,
    second,
    p1Total: roundTo(o.p1 + s1ToP[0] + s2ToP[0] + second[0], 6),
    p2Total: roundTo(o.p2 + s1ToP[1] + s2ToP[1] + second[1], 6),
  }
}

// ---------- 製造間接費の配賦差異（予定配賦） ----------

export interface ApplyVarianceResult {
  /** 予定配賦率 ＝ 年間予算 ÷ 年間基準操業度 */
  rate: number
  /** 予定配賦額 ＝ 予定配賦率 × 実際操業度 */
  applied: number
  /** 実際操業度における予算額（固定予算なら月間予算そのもの） */
  allowed: number
  /** 製造間接費配賦差異 ＝ 予定配賦額 − 実際発生額 */
  total: number
  budget: number
  operation: number
}

/**
 * 予算差異 ＝ 予算額 − 実際発生額、操業度差異 ＝ 予定配賦額 − 予算額。
 * 固定予算：予算額は操業度にかかわらず月間予算額。
 * 公式法変動予算：予算額 ＝ 変動費率 × 実際操業度 ＋ 月間固定費予算。
 */
export function applyVariance(o:
  | { kind: 'fixed'; annualBudget: number; annualHours: number; actHours: number; actual: number }
  | { kind: 'formula'; varRate: number; annualFixed: number; annualHours: number; actHours: number; actual: number },
): ApplyVarianceResult {
  let rate: number
  let allowed: number
  if (o.kind === 'fixed') {
    rate = o.annualBudget / o.annualHours
    allowed = o.annualBudget / 12
  } else {
    rate = o.varRate + o.annualFixed / o.annualHours
    allowed = o.varRate * o.actHours + o.annualFixed / 12
  }
  rate = roundTo(rate, 6)
  allowed = roundTo(allowed, 6)
  const applied = roundTo(rate * o.actHours, 6)
  return {
    rate,
    applied,
    allowed,
    total: roundTo(applied - o.actual, 6),
    budget: roundTo(allowed - o.actual, 6),
    operation: roundTo(applied - allowed, 6),
  }
}

// ---------- 直接原価計算と全部原価計算 ----------

export interface CostingCompareInput {
  price: number
  varMfg: number
  varSell: number
  /** 当期の固定製造間接費 */
  fixedMfg: number
  fixedSell: number
  beginQty: number
  /** 期首製品1個あたりの固定製造間接費（前期の単価） */
  beginFixedUnit: number
  produced: number
  sold: number
}

export interface CostingCompareResult {
  endQty: number
  cm: number
  directOp: number
  fixedUnit: number
  endFixed: number
  beginFixed: number
  fullOp: number
  /** 全部原価計算の営業利益 − 直接原価計算の営業利益 */
  diff: number
}

/**
 * 製品の払出しは先入先出法。仕掛品はないものとする。
 * 全部原価計算では固定製造間接費が製品原価に入るので、期末製品に含まれる分は翌期へ繰り越され、
 * 期首製品に含まれる分は当期の費用になる。よって
 *   全部原価計算の営業利益 ＝ 直接原価計算の営業利益 ＋ 期末在庫の固定製造間接費 − 期首在庫の固定製造間接費
 */
export function compareCosting(o: CostingCompareInput): CostingCompareResult {
  const endQty = o.beginQty + o.produced - o.sold
  const cm = (o.price - o.varMfg - o.varSell) * o.sold
  const directOp = cm - o.fixedMfg - o.fixedSell
  const fixedUnit = roundTo(o.fixedMfg / o.produced, 6)
  const endFixed = roundTo(endQty * fixedUnit, 6)
  const beginFixed = o.beginQty * o.beginFixedUnit
  const fullOp = roundTo(directOp + endFixed - beginFixed, 6)
  return { endQty, cm, directOp, fixedUnit, endFixed, beginFixed, fullOp, diff: roundTo(fullOp - directOp, 6) }
}

/**
 * 直接原価計算の損益計算書（段階利益）。製品の払出しは先入先出法（販売量 ≧ 期首製品）。
 * 期首製品の変動製造原価の単価は、当期の単価と違ってよい。
 */
export function directCostingPL(o: CostingCompareInput & { beginVarUnit: number }) {
  const sales = o.price * o.sold
  const varCogs = o.beginQty * o.beginVarUnit + (o.sold - o.beginQty) * o.varMfg
  const mfgMargin = sales - varCogs
  const varSellTotal = o.varSell * o.sold
  const cm = mfgMargin - varSellTotal
  const fixedTotal = o.fixedMfg + o.fixedSell
  const endQty = o.beginQty + o.produced - o.sold
  return { sales, varCogs, mfgMargin, varSellTotal, cm, fixedTotal, op: cm - fixedTotal, endQty, endInv: endQty * o.varMfg }
}
