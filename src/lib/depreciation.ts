// 減価償却の計算。端数は「円未満切捨て」で統一する（問題文にも明示する）。

/** 200%定率法の償却率・改定償却率・保証率（耐用年数省令 別表第十。2級でよく出る年数のみ） */
export const DB200_TABLE: Record<number, { rate: number; revised: number; guarantee: number }> = {
  4: { rate: 0.5, revised: 1.0, guarantee: 0.12499 },
  5: { rate: 0.4, revised: 0.5, guarantee: 0.108 },
  6: { rate: 0.333, revised: 0.334, guarantee: 0.09911 },
  8: { rate: 0.25, revised: 0.334, guarantee: 0.07909 },
  10: { rate: 0.2, revised: 0.25, guarantee: 0.06552 },
}

/**
 * 200%定率法：取得から years 年分（期首取得・1年分ずつ）の各年の償却額。
 * 償却額が「取得原価 × 保証率（償却保証額）」を下回った年から、
 * その年の期首帳簿価額 × 改定償却率 の均等償却に切り替える。
 */
export function db200Schedule(cost: number, life: number, years: number): number[] {
  const t = DB200_TABLE[life]
  if (!t) throw new Error(`耐用年数${life}年の償却率が未登録`)
  const guaranteeAmount = Math.floor(cost * t.guarantee)
  const out: number[] = []
  let book = cost
  let switched: number | null = null
  for (let y = 0; y < years; y++) {
    let dep: number
    if (switched !== null) {
      dep = switched
    } else {
      dep = Math.floor(book * t.rate)
      if (dep < guaranteeAmount) {
        switched = Math.floor(book * t.revised)
        dep = switched
      }
    }
    // 備忘価額1円を残す（2級の問題では通常ここまで進まない）
    dep = Math.min(dep, book - 1)
    out.push(dep)
    book -= dep
  }
  return out
}

/** 当期の期首帳簿価額に対する、月割の当期償却額（200%定率法） */
export function db200PartialYear(cost: number, life: number, fullYearsBefore: number, months: number): number {
  const sched = db200Schedule(cost, life, fullYearsBefore + 1)
  const yearDep = sched[fullYearsBefore]
  return Math.floor((yearDep * months) / 12)
}

/** 定額法（残存価額ゼロ）の月割償却額 */
export function straightLine(cost: number, life: number, months: number): number {
  return Math.floor((cost * months) / (life * 12))
}

export interface DbSaleResult {
  accumulated: number
  currentDep: number
  bookAtSale: number
  gainLoss: number // プラスなら売却益、マイナスなら売却損
}

/** 200%定率法の固定資産を期中に売却したときの計算 */
export function db200Sale(cost: number, life: number, fullYears: number, monthsThisYear: number, proceeds: number): DbSaleResult {
  const sched = db200Schedule(cost, life, fullYears)
  const accumulated = sched.reduce((a, b) => a + b, 0)
  const currentDep = db200PartialYear(cost, life, fullYears, monthsThisYear)
  const bookAtSale = cost - accumulated - currentDep
  return { accumulated, currentDep, bookAtSale, gainLoss: proceeds - bookAtSale }
}
