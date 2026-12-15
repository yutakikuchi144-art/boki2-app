import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { CALC_TEMPLATES } from './index'

const SEEDS = 500

describe.each(CALC_TEMPLATES.map((t) => [t.id, t] as const))('%s', (_id, tpl) => {
  it('どの数字でも、答えが有効な値になる', () => {
    for (let s = 1; s <= SEEDS; s++) {
      const p = tpl.generate(createRng(s))
      expect(p.fields.length).toBeGreaterThan(0)
      expect(p.fields.some((f) => f.final)).toBe(true)
      const ids = new Set<string>()
      for (const f of p.fields) {
        expect(ids.has(f.id), `${f.id} が重複`).toBe(false)
        ids.add(f.id)
        expect(Number.isFinite(f.answer), `${f.label} seed=${s}`).toBe(true)
        expect(f.answer, `${f.label} seed=${s}`).toBeGreaterThan(0)
        // 指定の桁数で割り切れている（整数の項目は整数）
        const k = 10 ** (f.decimals ?? 0)
        expect(Math.abs(Math.round(f.answer * k) - f.answer * k), `${f.label}=${f.answer} seed=${s}`).toBeLessThan(1e-6)
      }
      const text = [p.text, ...p.table.flat(), ...p.calc].join('')
      expect(text).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
})

describe('差異の合計が総差異と一致する', () => {
  const signed = (f: { answer: number; dir?: string }) => (f.dir === 'unfav' ? -f.answer : f.answer)
  it.each(['calc-var-dm', 'calc-var-dl', 'calc-var-oh'])('%s', (id) => {
    const tpl = CALC_TEMPLATES.find((t) => t.id === id)!
    for (let s = 1; s <= SEEDS; s++) {
      const p = tpl.generate(createRng(s))
      const vars = p.fields.filter((f) => f.dir && f.id !== 'total')
      const total = p.fields.find((f) => f.id === 'total')!
      expect(vars.reduce((a, f) => a + signed(f), 0)).toBe(signed(total))
    }
  })
})

describe('CVP：損益分岐点売上高で営業利益が0になる', () => {
  it.each(['calc-cvp-unit', 'calc-cvp-pl'])('%s', (id) => {
    const tpl = CALC_TEMPLATES.find((t) => t.id === id)!
    for (let s = 1; s <= SEEDS; s++) {
      const p = tpl.generate(createRng(s))
      const ratio = p.fields.find((f) => f.id === 'cmRatio')!.answer
      const bep = p.fields.find((f) => f.id === 'bep')!.answer
      if (p.figure.kind !== 'cvp') throw new Error('figure')
      expect((bep * ratio) / 100).toBeCloseTo(p.figure.fixed, 6)
      expect(bep).toBeLessThan(p.figure.sales)
    }
  })
})
