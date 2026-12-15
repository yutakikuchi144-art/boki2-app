import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { ALL_ACCOUNTS } from '../accounts'
import { JOURNAL_TEMPLATES } from './index'
import { buildDbSale } from './固定資産'

describe('仕訳問題データの検査（全テンプレート × 300通りの数字）', () => {
  it('80問以上あり、IDが重複しない', () => {
    expect(JOURNAL_TEMPLATES.length).toBeGreaterThanOrEqual(80)
    expect(new Set(JOURNAL_TEMPLATES.map((t) => t.id)).size).toBe(JOURNAL_TEMPLATES.length)
  })

  for (const tpl of JOURNAL_TEMPLATES) {
    it(`${tpl.topic} / ${tpl.title}`, () => {
      expect(tpl.rangeVersion).toBe('2026')
      for (let seed = 1; seed <= 300; seed++) {
        const q = tpl.generate(createRng(seed * 7919 + tpl.id.length))
        const ctx = `${tpl.id} seed=${seed}`
        expect(q.text, ctx).not.toMatch(/NaN|undefined|Infinity/)
        expect(q.lines.length, ctx).toBeGreaterThanOrEqual(2)
        let d = 0
        let c = 0
        for (const l of q.lines) {
          expect(ALL_ACCOUNTS.has(l.account), `${ctx} 科目「${l.account}」が一覧にない`).toBe(true)
          expect(Number.isInteger(l.amount) && l.amount > 0, `${ctx} ${l.account} ${l.amount}`).toBe(true)
          if (l.side === 'debit') d += l.amount
          else c += l.amount
        }
        expect(d, `${ctx} 貸借不一致`).toBe(c)
        for (const a of q.confusables ?? []) expect(ALL_ACCOUNTS.has(a), `${ctx} 紛らわしい科目「${a}」`).toBe(true)
        expect(q.hints.length, ctx).toBeGreaterThanOrEqual(1)
        expect(q.calc.join(''), ctx).not.toMatch(/NaN|undefined/)
      }
    })
  }
})

it('教科書例：備品の期中売却（200%定率法）', () => {
  const q = buildDbSale({ cost: 800000, life: 8, fullYears: 2, months: 6, proceeds: 350000, acqYear: 3 })
  const get = (acct: string) => q.lines.find((l) => l.account === acct)?.amount
  expect(q.text).toContain('×5年9月30日')
  expect(get('備品減価償却累計額')).toBe(350000)
  expect(get('減価償却費')).toBe(56250)
  expect(get('固定資産売却損')).toBe(43750)
  expect(get('未収入金')).toBe(350000)
  expect(get('備品')).toBe(800000)
})
