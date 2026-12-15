// 決算整理（第3問の部品）の計算。画面とは切り離し、テストで検算する。

export interface InventoryResult {
  /** 期末商品帳簿棚卸高（原価 × 帳簿数量） */
  bookValue: number
  /** 売上原価 ＝ 期首商品 ＋ 当期仕入 − 期末商品帳簿棚卸高 */
  cogs: number
  /** 棚卸減耗損 ＝ 原価 × (帳簿数量 − 実地数量) */
  shrinkage: number
  /** 商品評価損 ＝ (原価 − 正味売却価額) × 実地数量 */
  writeDown: number
  /** B/S 商品 ＝ min(原価, 正味売却価額) × 実地数量 */
  inventory: number
}

export function inventoryClose(o: { begin: number; purchase: number; unitCost: number; bookQty: number; actualQty: number; nrv: number }): InventoryResult {
  const bookValue = o.unitCost * o.bookQty
  const shrinkage = o.unitCost * (o.bookQty - o.actualQty)
  const writeDown = Math.max(0, o.unitCost - o.nrv) * o.actualQty
  return {
    bookValue,
    cogs: o.begin + o.purchase - bookValue,
    shrinkage,
    writeDown,
    inventory: Math.min(o.unitCost, o.nrv) * o.actualQty,
  }
}

/** 貸倒引当金（差額補充法）。diff がプラスなら繰入、マイナスなら戻入 */
export function allowance(o: { receivables: number; ratePct: number; balance: number }) {
  const required = Math.round((o.receivables * o.ratePct) / 100)
  return { required, diff: required - o.balance }
}

/** 満期保有目的債券の償却原価法（定額法・月割） */
export function amortizedCost(o: { face: number; cost: number; totalMonths: number; months: number }) {
  const amort = ((o.face - o.cost) * o.months) / o.totalMonths
  return { amort, carrying: o.cost + amort }
}

/** 定額法（残存価額ゼロ）・月割 */
export function straightLineDep(cost: number, life: number, months = 12) {
  return (cost * months) / (life * 12)
}

/** 経過勘定：月割の金額 */
export const monthly = (annual: number, months: number) => (annual * months) / 12

/** 法人税等：課税所得 × 税率、中間納付を差し引いた残りが未払法人税等 */
export function incomeTax(o: { pretax: number; addBack: number; ratePct: number; prepaid: number }) {
  const tax = ((o.pretax + o.addBack) * o.ratePct) / 100
  return { tax, payable: tax - o.prepaid, netIncome: o.pretax - tax }
}
