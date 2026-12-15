import type { Dir } from '../../lib/costing'
import type { Rng } from '../../lib/rng'

export type Unit = '円' | 'kg' | '時間' | '個' | '%' | '倍'

export interface CalcField {
  id: string
  label: string
  unit: Unit
  /** 正解（差異なら絶対値）。選択だけの項目では省略 */
  answer?: number
  /** 小数第何位まで答えるか（省略時は整数） */
  decimals?: number
  /** 差異のときだけ：有利／不利も答えさせる（二択の項目でも使う：fav＝1つ目、unfav＝2つ目） */
  dir?: Dir
  /** 二択の文言（省略時は「有利（貸方）／不利（借方）」） */
  dirLabels?: [string, string]
  /** 最終結果なら true（途中の数値は false） */
  final?: boolean
}

export type Figure =
  | {
      kind: 'box'
      costName: string
      priceName: string
      qtyName: string
      qtyUnit: string
      stdPrice: number
      actPrice: number
      stdQty: number
      actQty: number
      stdCost: number
      price: number
      quantity: number
    }
  | {
      kind: 'shutter'
      varRate: number
      fixedRate: number
      stdHours: number
      actHours: number
      normalHours: number
      applied: number
      budget: number
      efficiency: number
      operation: number
    }
  | {
      /** 総合原価計算の仕掛品ボックス（材料費・加工費） */
      kind: 'wip'
      boxes: { title: string; left: WipCell[]; right: WipCell[] }[]
    }
  | {
      /** 表（部門費配賦表、損益計算書の比較など） */
      kind: 'table'
      head: string[]
      rows: string[][]
      /** 太字にする行 */
      strong?: number[]
    }
  | {
      /** 予定配賦の差異（予算差異・操業度差異）の図 */
      kind: 'applyChart'
      budgetKind: 'fixed' | 'formula'
      rate: number
      varRate: number
      monthlyFixed: number
      normalHours: number
      actHours: number
      actual: number
      applied: number
      allowed: number
      budget: number
      operation: number
    }
  | {
      kind: 'cvp'
      sales: number
      fixed: number
      cmRatio: number
      bep: number
      target?: number
    }

export interface WipCell {
  label: string
  qty: string
  amount?: string
  /** 計算で求める欄（強調） */
  solve?: boolean
}

export interface CalcProblem {
  /** 問題文（指示） */
  text: string
  /** 資料（左：項目、右：値） */
  table: [string, string][]
  /** 端数処理のルール（問題ごとに明示） */
  rounding: string
  /** 入力させる項目（途中の数値 → 最終結果の順） */
  fields: CalcField[]
  hints: string[]
  /** なぜそう計算するか */
  why: string
  /** 計算（1行ずつ） */
  calc: string[]
  /** 公式 */
  formulas: string[]
  figure: Figure
}

export interface CalcTemplate {
  id: string
  topic: string
  exam: '第5問'
  rangeVersion: '2026'
  title: string
  generate: (r: Rng) => CalcProblem
}

export function c(topic: string, defs: { id: string; title: string; generate: (r: Rng) => CalcProblem }[]): CalcTemplate[] {
  return defs.map((d) => ({ ...d, topic, exam: '第5問', rangeVersion: '2026' }))
}

/** 0 を除いた整数（step 刻み） */
export function nonZero(r: Rng, min: number, max: number, step = 1): number {
  for (;;) {
    const v = r.int(min, max) * step
    if (v !== 0) return v
  }
}

export const n = (v: number) => v.toLocaleString('ja-JP', { maximumFractionDigits: 6 })
export const y = (v: number) => `${n(v)}円`
