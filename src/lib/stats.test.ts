import { expect, it } from 'vitest'
import { createRng } from './rng'
import { READINESS_GROUPS, categoryOfQid, quickQueue, readiness, reviewBreakdown, streak, topicQueue } from './stats'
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

it('受験の目安：8論点すべてに論点が割り当てられ、10回以上・70%以上で合格圏', () => {
  expect(READINESS_GROUPS).toHaveLength(8)
  const d = emptyData()
  expect(readiness(d).readyCount).toBe(0)
  // 商業の仕訳：10回中7回正解 → 合格圏
  d.attempts = Array.from({ length: 10 }, (_, i) => att('2026-12-14', 'リース', i < 7))
  // 差異分析：5回全問正解でも回数不足
  d.attempts.push(...Array.from({ length: 5 }, () => att('2026-12-14', '差異分析', true)))
  // 連結：10回中6回 → 70%未満
  d.attempts.push(...Array.from({ length: 10 }, (_, i) => ({ ...att('2026-12-14', '連結', i < 6), qid: 'cons-s1' })))
  const r = readiness(d)
  const by = new Map(r.groups.map((g) => [g.name, g]))
  expect(by.get('商業の仕訳')!.ready).toBe(true)
  expect(by.get('差異分析')!.ready).toBe(false)
  expect(by.get('連結')!.ready).toBe(false)
  expect(r.readyCount).toBe(1)
  expect(r.allReady).toBe(false)
})
