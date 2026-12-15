import { describe, expect, it } from 'vitest'
import type { CalcField } from '../data/calc/types'
import { formatNumberInput, gradeCalc, parseNumber } from './calcGrading'

describe('parseNumber', () => {
  it('カンマ・全角・小数・単位を許す', () => {
    expect(parseNumber('43,000')).toBe(43000)
    expect(parseNumber('４３，０００円')).toBe(43000)
    expect(parseNumber('33.3')).toBe(33.3)
    expect(parseNumber('３３．３%')).toBe(33.3)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('1.2.3')).toBeNull()
  })
})

describe('formatNumberInput', () => {
  it('整数はカンマ区切り、小数は桁数まで', () => {
    expect(formatNumberInput('43000')).toBe('43,000')
    expect(formatNumberInput('33.35', 1)).toBe('33.3')
    expect(formatNumberInput('3.', 2)).toBe('3.')
    expect(formatNumberInput('1234.5', 2)).toBe('1,234.5')
  })
})

describe('gradeCalc', () => {
  const fields: CalcField[] = [
    { id: 'stdQty', label: '標準消費量', unit: 'kg', answer: 2000 },
    { id: 'price', label: '価格差異', unit: '円', answer: 43000, dir: 'unfav', final: true },
    { id: 'safety', label: '安全余裕率', unit: '%', answer: 33.3, decimals: 1, final: true },
  ]
  it('すべて正解', () => {
    const g = gradeCalc(fields, {
      stdQty: { value: '2,000' },
      price: { value: '43,000', dir: 'unfav' },
      safety: { value: '33.3' },
    })
    expect(g.allCorrect).toBe(true)
    expect(g.correctCount).toBe(3)
  })
  it('有利・不利の取り違えは不正解（金額だけ合っていることを示す）', () => {
    const g = gradeCalc(fields, { stdQty: { value: '2000' }, price: { value: '43000', dir: 'fav' }, safety: { value: '33.33' } })
    expect(g.allCorrect).toBe(false)
    expect(g.correctCount).toBe(1)
    expect(g.results[1].dirOnlyWrong).toBe(true)
    expect(g.results[2].correct).toBe(false)
  })
})
