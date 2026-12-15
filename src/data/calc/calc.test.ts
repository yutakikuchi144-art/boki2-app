import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { CALC_BY_ID, CALC_TEMPLATES } from './index'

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
        if (f.answer === undefined) {
          // 二択だけの項目
          expect(f.dir && f.dirLabels, `${f.label}`).toBeTruthy()
          continue
        }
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
  const signed = (f: { answer?: number; dir?: string }) => (f.dir === 'unfav' ? -f.answer! : f.answer!)
  it.each(['calc-var-dm', 'calc-var-dl', 'calc-var-oh', 'calc-apply-fixed', 'calc-apply-formula'])('%s', (id) => {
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
      const ratio = p.fields.find((f) => f.id === 'cmRatio')!.answer!
      const bep = p.fields.find((f) => f.id === 'bep')!.answer!
      if (p.figure.kind !== 'cvp') throw new Error('figure')
      expect((bep * ratio) / 100).toBeCloseTo(p.figure.fixed, 6)
      expect(bep).toBeLessThan(p.figure.sales)
    }
  })
})

const gen = (id: string, s: number) => CALC_TEMPLATES.find((t) => t.id === id)!.generate(createRng(s))
const ans = (p: ReturnType<typeof gen>, id: string) => p.fields.find((f) => f.id === id)!.answer!

describe('総合原価計算：完成品原価 ＋ 月末仕掛品原価 ＝ 月初 ＋ 当月 − 評価額', () => {
  it.each(['calc-proc-avg', 'calc-proc-fifo'])('%s', (id) => {
    const seen = new Set<string>()
    for (let s = 1; s <= SEEDS; s++) {
      const p = gen(id, s)
      const yen = (t: string) => [...t.matchAll(/([\d,]+)円/g)].map((m) => Number(m[1].replace(/,/g, '')))
      const [bm, bc] = yen(p.table.find(([k]) => k === '月初仕掛品原価')![1])
      const [im, ic] = yen(p.table.find(([k]) => k === '当月製造費用')![1])
      const scrap = p.text.includes('評価額（処分価額）') ? yen(p.text.split('仕損品には1個あたり')[1])[0] * Number(p.table.find(([k]) => k.includes('正常'))![1].split('個')[0].replace(/,/g, '')) : 0
      expect(ans(p, 'completedCost') + ans(p, 'endCost')).toBe(bm + bc + im + ic - scrap)
      expect(ans(p, 'endMat') + ans(p, 'endConv')).toBe(ans(p, 'endCost'))
      seen.add(p.fields[0].dir!)
    }
    expect(seen.size).toBe(2) // 完成品のみ負担・両者負担の両方が出る
  })
})

describe('部門別配賦：配賦後の製造部門費の合計 ＝ 全部門費の合計', () => {
  it.each(['calc-dept-direct', 'calc-dept-recip'])('%s', (id) => {
    for (let s = 1; s <= SEEDS; s++) {
      const p = gen(id, s)
      const total = [...p.table[0][1].matchAll(/([\d,]+)円/g)].reduce((a, m) => a + Number(m[1].replace(/,/g, '')), 0)
      expect(ans(p, 'p1') + ans(p, 'p2')).toBe(total)
    }
  })
})

describe('直接原価計算：差 ＝ 期末の固定製造間接費 − 期首の固定製造間接費', () => {
  it('calc-dc-diff', () => {
    for (let s = 1; s <= SEEDS; s++) {
      const p = gen('calc-dc-diff', s)
      const f = (id: string) => p.fields.find((x) => x.id === id)?.answer ?? 0
      const diff = p.fields.find((x) => x.id === 'diff')!
      const signed = diff.dir === 'fav' ? diff.answer! : -diff.answer!
      expect(f('fullOp') - f('directOp')).toBe(signed)
      expect(f('endFixed') - f('beginFixed')).toBe(signed)
    }
  })
})

describe('総合原価計算：減損の問題では「仕損」と書かない', () => {
  it.each(['calc-proc-avg', 'calc-proc-fifo'])('%s', (id) => {
    let gen = 0
    for (let s = 1; s <= 300; s++) {
      const q = CALC_BY_ID.get(id)!.generate(createRng(s))
      const all = JSON.stringify({ ...q, title: undefined })
      if (q.text.includes('正常減損')) {
        gen++
        expect(all, `seed=${s}`).not.toContain('仕損')
        expect(q.why).toContain('減損')
      } else {
        expect(q.text).toContain('正常仕損')
        expect(all).not.toContain('減損')
      }
    }
    expect(gen).toBeGreaterThan(50)
  })
})
