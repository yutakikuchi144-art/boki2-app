import { describe, expect, it } from 'vitest'
import { applyResult, dueItems } from './review'

describe('復習スケジュール', () => {
  it('不正解なら翌日に入る', () => {
    const r = applyResult({}, 'q1', false, '2026-12-14')
    expect(r.map.q1).toEqual({ qid: 'q1', stage: 0, due: '2026-12-15' })
  })
  it('正解ごとに 3日後 → 7日後 → 14日後 → 卒業', () => {
    let m = applyResult({}, 'q1', false, '2026-12-14').map
    m = applyResult(m, 'q1', true, '2026-12-15').map
    expect(m.q1.due).toBe('2026-12-18')
    m = applyResult(m, 'q1', true, '2026-12-18').map
    expect(m.q1.due).toBe('2026-12-25')
    m = applyResult(m, 'q1', true, '2026-12-25').map
    expect(m.q1.due).toBe('2027-01-08')
    m = applyResult(m, 'q1', true, '2027-01-08').map
    expect(m.q1).toBeUndefined()
  })
  it('途中で間違えたら最初（翌日）に戻る', () => {
    let m = applyResult({}, 'q1', false, '2026-12-14').map
    m = applyResult(m, 'q1', true, '2026-12-15').map
    m = applyResult(m, 'q1', false, '2026-12-18').map
    expect(m.q1).toEqual({ qid: 'q1', stage: 0, due: '2026-12-19' })
  })
  it('復習日より前に正解しても段階は進まない', () => {
    const m = applyResult({}, 'q1', false, '2026-12-14').map
    const m2 = applyResult(m, 'q1', true, '2026-12-14').map
    expect(m2.q1.stage).toBe(0)
  })
  it('今日が期日以前のものだけ出す', () => {
    const m = {
      a: { qid: 'a', stage: 0, due: '2026-12-14' },
      b: { qid: 'b', stage: 1, due: '2026-12-20' },
      c: { qid: 'c', stage: 0, due: '2026-12-01' },
    }
    expect(dueItems(m, '2026-12-14').map((x) => x.qid)).toEqual(['c', 'a'])
  })
})
