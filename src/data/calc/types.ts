import type { Dir } from '../../lib/costing'
import type { Rng } from '../../lib/rng'

export type Unit = '円' | 'kg' | '時間' | '個' | '%' | '倍'

export interface CalcField {
  id: string
  label: string
  unit: Unit
  /** 正解（差異なら絶対値） */
  answer: number
  /** 小数第何位まで答えるか（省略時は整数） */
  decimals?: number
  /** 差異のときだけ：有利／不利も答えさせる */
  dir?: Dir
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
      kind: 'cvp'
      sales: number
      fixed: number
      cmRatio: number
      bep: number
      target?: number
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
