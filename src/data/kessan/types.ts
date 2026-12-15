import type { Rng } from '../../lib/rng'
import type { CalcField } from '../calc/types'
import type { Line } from '../journal/types'

export interface KessanProblem {
  /** 問題文 */
  text: string
  /** 資料（決算整理前残高など） */
  table: [string, string][]
  /** 決算整理仕訳 */
  lines: Line[]
  /** P/L・B/S の項目と金額 */
  fields: CalcField[]
  hints: string[]
  why: string
  calc: string[]
  confusables?: string[]
}

export interface KessanTemplate {
  id: string
  topic: string
  exam: '第3問'
  rangeVersion: '2026'
  title: string
  generate: (r: Rng) => KessanProblem
}

export function k(topic: string, defs: { id: string; title: string; generate: (r: Rng) => KessanProblem }[]): KessanTemplate[] {
  return defs.map((d) => ({ ...d, topic, exam: '第3問', rangeVersion: '2026' }))
}

/** P/L・B/S の項目（金額） */
export const pl = (id: string, label: string, answer: number) => ({ id, label: `P/L ${label}`, unit: '円' as const, answer, final: true })
export const bs = (id: string, label: string, answer: number) => ({ id, label: `B/S ${label}`, unit: '円' as const, answer, final: true })
