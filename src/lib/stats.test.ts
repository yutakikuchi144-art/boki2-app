import { expect, it } from 'vitest'
import { createRng } from './rng'
import { categoryOfQid, quickQueue, reviewBreakdown, streak, topicQueue } from './stats'
import { emptyData, type Attempt } from './storage'

const att = (day: string, topic = 'リース', correct = true): Attempt => ({
  qid: 'lease-start-gross', topic, at: '', day, correct, seed: 1,
})

it('連続学習日数', () => {
  const d = emptyData()
  d.attempts = [att('2026-12-12'), att('2026-12-13'), att('2026-12-14')]
  expect(streak(d, '2026-12-14')).toBe(3)
  expect(streak(d, '2026-12-15')).toBe(3) // 今日まだ解いていない
  expect(streak(d, '2026-12-16')).toBe(0)
})

it('5分モードは苦手な論点から5問', () => {
  const d = emptyData()
  d.attempts = [att('2026-12-14', 'リース', false), att('2026-12-14', '手形', true)]
  const q = quickQueue(d, createRng(1))
  expect(q).toHaveLength(5)
  expect(new Set(q.map((x) => x.qid)).size).toBe(5)
})

it('計算ドリルの論点は数字を変えて5問、パターンを順に回す', () => {
  const q = topicQueue('差異分析', createRng(3))
  expect(q).toHaveLength(5)
  expect(new Set(q.map((x) => x.qid)).size).toBe(3)
  expect(q.every((x) => categoryOfQid(x.qid) === '工業簿記')).toBe(true)
})

it('計算ドリルの復習は「工業」に数える', () => {
  const d = emptyData()
  d.review = { 'calc-cvp-unit': { qid: 'calc-cvp-unit', stage: 0, due: '2026-12-15' } }
  expect(reviewBreakdown(d, '2026-12-15')).toMatchObject({ total: 1, kogyo: 1 })
})
