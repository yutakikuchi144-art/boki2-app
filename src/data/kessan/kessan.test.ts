import { describe, expect, it } from 'vitest'
import { ALL_ACCOUNTS } from '../accounts'
import { createRng } from '../../lib/rng'
import { KESSAN_TEMPLATES } from './index'

describe.each(KESSAN_TEMPLATES.map((t) => [t.id, t] as const))('%s', (_id, tpl) => {
  it('どの数字でも、仕訳の貸借が一致し、答えが有効な値になる', () => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl.generate(createRng(s))
      let debit = 0
      let credit = 0
      for (const l of p.lines) {
        expect(ALL_ACCOUNTS.has(l.account), `${l.account} が科目一覧にない`).toBe(true)
        expect(Number.isInteger(l.amount) && l.amount > 0, `${l.account}=${l.amount} seed=${s}`).toBe(true)
        if (l.side === 'debit') debit += l.amount
        else credit += l.amount
      }
      expect(debit, `seed=${s}`).toBe(credit)
      for (const f of p.fields) {
        expect(Number.isInteger(f.answer) && f.answer! > 0, `${f.label}=${f.answer} seed=${s}`).toBe(true)
      }
      for (const c of p.confusables ?? []) expect(ALL_ACCOUNTS.has(c), c).toBe(true)
      expect([p.text, ...p.table.flat(), ...p.calc].join('')).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})

it('決算整理は約12パターン', () => {
  expect(KESSAN_TEMPLATES.length).toBe(12)
})
