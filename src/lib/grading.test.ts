import { describe, expect, it } from 'vitest'
import { grade } from './grading'

const A = [
  { side: 'debit' as const, account: '備品減価償却累計額', amount: 350000 },
  { side: 'debit' as const, account: '減価償却費', amount: 56250 },
  { side: 'debit' as const, account: '未収入金', amount: 350000 },
  { side: 'debit' as const, account: '固定資産売却損', amount: 43750 },
  { side: 'credit' as const, account: '備品', amount: 800000 },
]

describe('仕訳の採点', () => {
  it('行の順番が違っても正解', () => {
    const r = grade(A, [...A].reverse())
    expect(r.allCorrect).toBe(true)
    expect(r.correctCount).toBe(5)
  })
  it('同じ科目を2行に分けて書いても合計が合えば正解', () => {
    const user = [...A.slice(1), { ...A[0], amount: 200000 }, { ...A[0], amount: 150000 }]
    expect(grade(A, user).allCorrect).toBe(true)
  })
  it('科目違いは × になり、余分な行として残る', () => {
    const user = A.map((l) => (l.account === '未収入金' ? { ...l, account: '売掛金' } : l))
    const r = grade(A, user)
    expect(r.allCorrect).toBe(false)
    expect(r.correctCount).toBe(4)
    expect(r.extras).toEqual([{ side: 'debit', account: '売掛金', amount: 350000 }])
  })
  it('金額違いは「あなたの答え」に金額が出る', () => {
    const user = A.map((l) => (l.account === '減価償却費' ? { ...l, amount: 50000 } : l))
    const r = grade(A, user)
    const bad = r.lines.find((l) => !l.correct)!
    expect(bad.line.account).toBe('減価償却費')
    expect(bad.yours?.amount).toBe(50000)
  })
  it('借方と貸方を取り違えたら不正解', () => {
    const user = A.map((l) => (l.account === '備品' ? { ...l, side: 'debit' as const } : l))
    expect(grade(A, user).allCorrect).toBe(false)
  })
})
