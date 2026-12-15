import { describe, expect, it } from 'vitest'
import { ALL_ACCOUNTS } from './accounts'
import { CONS_STEP_NAMES, makeScenario } from './consolidation'
import { createRng } from '../lib/rng'

describe('連結ステップ練習の設例', () => {
  it('どの数字でも、各ステップの仕訳の貸借が一致し、金額は正の整数になる', () => {
    for (let s = 1; s <= 500; s++) {
      const sc = makeScenario(createRng(s))
      expect(sc.steps.map((x) => x.circle).filter((v, i, a) => a.indexOf(v) === i)).toHaveLength(CONS_STEP_NAMES.length)
      for (const st of sc.steps) {
        let d = 0
        let c = 0
        for (const l of st.lines ?? []) {
          expect(ALL_ACCOUNTS.has(l.account), l.account).toBe(true)
          expect(Number.isInteger(l.amount) && l.amount > 0, `${st.id} ${l.account}=${l.amount} seed=${s}`).toBe(true)
          if (l.side === 'debit') d += l.amount
          else c += l.amount
        }
        expect(d, `${st.id} seed=${s}`).toBe(c)
        for (const f of st.fields ?? []) expect(Number.isInteger(f.answer) && f.answer! > 0, `${st.id} ${f.label} seed=${s}`).toBe(true)
        for (const a of st.confusables ?? []) expect(ALL_ACCOUNTS.has(a), a).toBe(true)
        expect([st.instruction, ...st.calc].join('')).not.toMatch(/NaN|undefined/)
      }
      // 開始仕訳の非支配株主持分 ＝ タイムテーブルの前期末
      const s1 = sc.steps[0].fields!
      const s2 = sc.steps[1].lines!
      expect(s2.find((l) => l.account === '非支配株主持分当期首残高')!.amount).toBe(s1.find((f) => f.id === 'nci1')!.answer)
    }
  })
})
