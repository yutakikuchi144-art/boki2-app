import { describe, expect, it } from 'vitest'
import { ALL_ACCOUNTS } from '../accounts'
import { createRng } from '../../lib/rng'
import { KESSAN_TEMPLATES, KESSAN_TOPICS } from './index'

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

it('決算整理は20パターンで、どの論点も2パターン以上ある', () => {
  expect(KESSAN_TEMPLATES.length).toBe(20)
  for (const t of KESSAN_TOPICS) expect(t.count, t.topic).toBeGreaterThanOrEqual(2)
  for (const topic of ['満期保有目的債券', 'その他有価証券', '税効果会計（決算）', '法人税等']) {
    expect(KESSAN_TOPICS.find((t) => t.topic === topic)!.count, topic).toBe(3)
  }
})

it('今回足した論点のパターンは、問題文と答える項目の形が違う', () => {
  for (const topic of ['満期保有目的債券', 'その他有価証券', '税効果会計（決算）', '法人税等']) {
    const shapes = KESSAN_TEMPLATES.filter((x) => x.topic === topic).map((x) => {
      const p = x.generate(createRng(1))
      return p.fields.map((f) => f.label).join('/') + '|' + p.lines.map((l) => l.side + l.account).join('/')
    })
    expect(new Set(shapes).size, topic).toBe(3)
  }
})

describe('足したパターンの検算（整理前残高 ＋ 仕訳 ＝ 答えの金額）', () => {
  const tpl = (id: string) => KESSAN_TEMPLATES.find((t) => t.id === id)!
  const num = (s: string) => Number(s.replace(/,/g, ''))
  const preBalance = (table: [string, string][], account: string) => num(table[0][1].match(new RegExp(`${account} ([\\d,]+)円`))![1])
  const net = (lines: { side: string; account: string; amount: number }[], account: string) =>
    lines.filter((l) => l.account === account).reduce((s, l) => s + (l.side === 'debit' ? l.amount : -l.amount), 0)
  const field = (p: { fields: { id: string; answer?: number }[] }, id: string) => p.fields.find((f) => f.id === id)!.answer!

  it.each([
    ['k-htm-2nd', '満期保有目的債券', 'carrying'],
    ['k-htm-premium', '満期保有目的債券', 'carrying'],
    ['k-afs-tax', 'その他有価証券', 'bs'],
    ['k-afs-reverse', 'その他有価証券', 'bs'],
  ])('%s：%s の期末残高', (id, account, fid) => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl(id).generate(createRng(s))
      expect(preBalance(p.table, account) + net(p.lines, account), `seed=${s}`).toBe(field(p, fid))
    }
  })

  it('k-afs-tax：評価差額 ＝ 繰延税金 ＋ 評価差額金（税率30%）', () => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl('k-afs-tax').generate(createRng(s))
      const dtx = field(p, 'dtx')
      const diff = field(p, 'diff')
      expect(dtx * 7, `seed=${s}`).toBe(diff * 3)
    }
  })

  it('k-tax-pl：税効果を入れると当期純利益 ＝ 税引前当期純利益 × 70%', () => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl('k-tax-pl').generate(createRng(s))
      const pretax = num(p.text.match(/税引前当期純利益は([\d,]+)円/)![1])
      expect(field(p, 'ni'), `seed=${s}`).toBe((pretax * 70) / 100)
    }
  })

  it('k-tax-both：期末の繰延税金資産 ＝ 整理前 ＋ 仕訳の増減', () => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl('k-tax-both').generate(createRng(s))
      expect(preBalance(p.table, '繰延税金資産') + net(p.lines, '繰延税金資産'), `seed=${s}`).toBe(field(p, 'dta'))
    }
  })

  it('k-income-tax-refund：還付額 ＝ 中間納付 − 税額（プラス）', () => {
    for (let s = 1; s <= 300; s++) {
      const p = tpl('k-income-tax-refund').generate(createRng(s))
      expect(preBalance(p.table, '仮払法人税等') - field(p, 'tax'), `seed=${s}`).toBe(field(p, 'refund'))
      expect(field(p, 'refund')).toBeGreaterThan(0)
    }
  })
})
