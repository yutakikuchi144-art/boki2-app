import type { CalcField } from '../data/calc/types'
import type { Dir } from './costing'

/** 入力欄の文字列 → 数値（全角・カンマ・単位を許し、小数も可）。空や不正なら null */
export function parseNumber(s: string): number | null {
  const half = s
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s円%％倍個時間kg]/g, '')
  if (!/^\d+(\.\d+)?$/.test(half)) return null
  return Number(half)
}

/** 入力中の表示用。整数の項目は3桁カンマ、小数の項目は数字と小数点だけ残す */
export function formatNumberInput(s: string, decimals = 0): string {
  const half = s.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  if (decimals > 0) {
    const cleaned = half.replace(/[^\d.]/g, '')
    const [int, ...rest] = cleaned.split('.')
    const intFmt = int ? Number(int).toLocaleString('ja-JP') : ''
    return rest.length ? `${intFmt}.${rest.join('').slice(0, decimals)}` : intFmt
  }
  const digits = half.replace(/[^\d]/g, '')
  return digits ? Number(digits).toLocaleString('ja-JP') : ''
}

export interface CalcInput {
  value: string
  dir?: Dir
}

export interface FieldResult {
  field: CalcField
  correct: boolean
  value: number | null
  dir?: Dir
  /** 金額は合っているが有利／不利が違う */
  dirOnlyWrong: boolean
}

export interface CalcGrade {
  allCorrect: boolean
  correctCount: number
  total: number
  results: FieldResult[]
}

export function gradeCalc(fields: CalcField[], inputs: Record<string, CalcInput | undefined>): CalcGrade {
  const results = fields.map((field): FieldResult => {
    const inp = inputs[field.id]
    const value = inp ? parseNumber(inp.value) : null
    const numOk = field.answer === undefined || (value !== null && Math.abs(value - field.answer) < 1e-9)
    const dirOk = !field.dir || inp?.dir === field.dir
    return { field, value, dir: inp?.dir, correct: numOk && dirOk, dirOnlyWrong: field.answer !== undefined && numOk && !dirOk }
  })
  const correctCount = results.filter((r) => r.correct).length
  return { allCorrect: correctCount === fields.length, correctCount, total: fields.length, results }
}
