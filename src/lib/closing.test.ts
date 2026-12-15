import { describe, expect, it } from 'vitest'
import { allowance, amortizedCost, incomeTax, inventoryClose, monthly, straightLineDep } from './closing'
import { acquisition, consolidate } from './consolidation'

describe('決算整理（教科書レベルの例題）', () => {
  it('売上原価・棚卸減耗損・商品評価損', () => {
    // 期首商品50,000、仕入800,000、期末帳簿100個@600、実地95個、正味売却価額@550
    const r = inventoryClose({ begin: 50000, purchase: 800000, unitCost: 600, bookQty: 100, actualQty: 95, nrv: 550 })
    expect(r.cogs).toBe(790000)
    expect(r.shrinkage).toBe(3000)
    expect(r.writeDown).toBe(4750)
    expect(r.inventory).toBe(52250)
    expect(r.inventory + r.shrinkage + r.writeDown).toBe(r.bookValue)
  })
  it('貸倒引当金（差額補充法）', () => {
    // 売掛金500,000・受取手形300,000の2%、残高10,000 → 繰入6,000
    expect(allowance({ receivables: 800000, ratePct: 2, balance: 10000 })).toEqual({ required: 16000, diff: 6000 })
    // 残高20,000なら戻入4,000
    expect(allowance({ receivables: 800000, ratePct: 2, balance: 20000 }).diff).toBe(-4000)
  })
  it('満期保有目的債券（償却原価法・定額法）', () => {
    // 額面1,000,000を980,000で当期首に取得、満期5年 → 1年分の償却4,000
    expect(amortizedCost({ face: 1000000, cost: 980000, totalMonths: 60, months: 12 })).toEqual({ amort: 4000, carrying: 984000 })
    // 10月1日取得なら6か月分
    expect(amortizedCost({ face: 1000000, cost: 980000, totalMonths: 60, months: 6 }).amort).toBe(2000)
  })
  it('減価償却（定額法・月割）', () => {
    expect(straightLineDep(3000000, 30)).toBe(100000)
    // 備品480,000、耐用年数4年、12月1日取得 → 4か月分
    expect(straightLineDep(480000, 4, 4)).toBe(40000)
  })
  it('経過勘定（月割）', () => {
    // 保険料年額36,000を8月1日に支払 → 翌期分4か月12,000
    expect(monthly(36000, 4)).toBe(12000)
  })
  it('法人税等', () => {
    // 税引前当期純利益1,000,000、損金不算入50,000、税率30%、中間納付150,000
    expect(incomeTax({ pretax: 1000000, addBack: 50000, ratePct: 30, prepaid: 150000 })).toEqual({ tax: 315000, payable: 165000, netIncome: 685000 })
  })
})

describe('連結（CLAUDE.md の例題）', () => {
  it('取得原価560,000円・70%取得、資本金500,000円＋利益剰余金200,000円 → のれん70,000円・非支配株主持分210,000円', () => {
    const r = acquisition(560000, 70, 500000, 200000)
    expect(r.goodwill).toBe(70000)
    expect(r.nci).toBe(210000)
  })
})

describe('連結（支配獲得後2年目）', () => {
  // 上の例題に、前期純利益100,000・前期配当40,000、当期純利益120,000・当期配当50,000、のれんは10年で償却
  // ダウン：親→子の売上300,000、子の期末商品のうち親から仕入れた分60,000、親の売上総利益率25%
  // アップ：子→親の売上200,000、親の期末商品のうち子から仕入れた分40,000、子の売上総利益率20%
  const r = consolidate({
    cost: 560000, sharePct: 70, capital: 500000, re0: 200000,
    prevNetIncome: 100000, prevDividend: 40000, netIncome: 120000, dividend: 50000, amortYears: 10,
    down: { sales: 300000, inventory: 60000, marginPct: 25 },
    up: { sales: 200000, inventory: 40000, marginPct: 20 },
  })
  it('タイムテーブル', () => {
    expect(r.re1).toBe(260000)
    expect(r.re2).toBe(330000)
    expect(r.nci1).toBe(228000)
    expect(r.nci2).toBe(249000)
    expect(r.amort).toBe(7000)
  })
  it('開始仕訳（貸借が一致する）', () => {
    // 利益剰余金当期首残高：200,000 ＋ 前期のれん償却7,000 ＋ (260,000 − 200,000) × 30% ＝ 225,000
    expect(r.opening).toEqual({ capital: 500000, re: 225000, goodwill: 63000, investment: 560000, nci: 228000 })
    const o = r.opening
    expect(o.capital + o.re + o.goodwill).toBe(o.investment + o.nci)
  })
  it('利益の振替・配当の修正', () => {
    expect(r.nciProfit).toBe(36000)
    expect(r.dividendParent).toBe(35000)
    expect(r.dividendNci).toBe(15000)
  })
  it('未実現利益（ダウン・アップ）', () => {
    expect(r.downUnrealized).toBe(15000)
    expect(r.upUnrealized).toBe(8000)
    expect(r.upNci).toBe(2400)
    // 当期末の非支配株主持分：249,000 − 2,400 ＝ 246,600
    expect(r.nciEnd).toBe(246600)
    // 当期首228,000 ＋ 利益36,000 − 配当15,000 − 未実現2,400 ＝ 246,600 とも一致
    expect(r.nci1 + r.nciProfit - r.dividendNci - r.upNci).toBe(r.nciEnd)
    expect(r.goodwillEnd).toBe(56000)
  })
})
