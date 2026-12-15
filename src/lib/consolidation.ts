// 連結会計（第2問）の計算。支配獲得日 ×1年3月31日、当期は ×2年4月1日〜×3年3月31日（支配獲得後2年目）。

export interface ConsInput {
  /** 子会社株式の取得原価 */
  cost: number
  /** 親会社の持分（%） */
  sharePct: number
  /** 子会社の資本金（期間中は変わらない） */
  capital: number
  /** 支配獲得日の利益剰余金 */
  re0: number
  prevNetIncome: number
  prevDividend: number
  netIncome: number
  dividend: number
  /** のれんの償却年数（定額法） */
  amortYears: number
  /** ダウンストリーム：親会社 → 子会社への売上高、子会社の期末商品のうち親会社から仕入れた分、親会社の売上総利益率（%） */
  down: { sales: number; inventory: number; marginPct: number }
  /** アップストリーム：子会社 → 親会社 */
  up: { sales: number; inventory: number; marginPct: number }
}

/** 支配獲得日の投資と資本の相殺：のれんと非支配株主持分 */
export function acquisition(cost: number, sharePct: number, capital: number, re: number) {
  const equity = capital + re
  const nci = (equity * (100 - sharePct)) / 100
  const goodwill = cost - (equity * sharePct) / 100
  return { equity, nci, goodwill }
}

export interface ConsResult {
  equity0: number
  goodwill: number
  nci0: number
  amort: number
  re1: number
  re2: number
  nci1: number
  /** 当期末の非支配株主持分（未実現利益の調整前） */
  nci2: number
  opening: { capital: number; re: number; goodwill: number; investment: number; nci: number }
  nciProfit: number
  dividendParent: number
  dividendNci: number
  downUnrealized: number
  upUnrealized: number
  upNci: number
  /** 当期末の非支配株主持分（アップストリームの未実現利益の調整後） */
  nciEnd: number
  /** 当期末ののれん未償却残高 */
  goodwillEnd: number
}

export function consolidate(o: ConsInput): ConsResult {
  const nciRate = (100 - o.sharePct) / 100
  const { equity: equity0, nci: nci0, goodwill } = acquisition(o.cost, o.sharePct, o.capital, o.re0)
  const amort = goodwill / o.amortYears
  const re1 = o.re0 + o.prevNetIncome - o.prevDividend
  const re2 = re1 + o.netIncome - o.dividend
  const nci1 = (o.capital + re1) * nciRate
  const nci2 = (o.capital + re2) * nciRate
  // 開始仕訳：支配獲得日の相殺 ＋ 前期の連結修正（のれん償却・利益の振替・配当の修正）を利益剰余金当期首残高でまとめる
  const opening = {
    capital: o.capital,
    re: o.re0 + amort + (re1 - o.re0) * nciRate,
    goodwill: goodwill - amort,
    investment: o.cost,
    nci: nci1,
  }
  const downUnrealized = (o.down.inventory * o.down.marginPct) / 100
  const upUnrealized = (o.up.inventory * o.up.marginPct) / 100
  const upNci = upUnrealized * nciRate
  return {
    equity0,
    goodwill,
    nci0,
    amort,
    re1,
    re2,
    nci1,
    nci2,
    opening,
    nciProfit: o.netIncome * nciRate,
    dividendParent: (o.dividend * o.sharePct) / 100,
    dividendNci: o.dividend * nciRate,
    downUnrealized,
    upUnrealized,
    upNci,
    nciEnd: nci2 - upNci,
    goodwillEnd: goodwill - amort * 2,
  }
}
