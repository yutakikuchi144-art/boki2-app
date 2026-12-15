import { expect, it } from 'vitest'
import { DEFAULT_PLAN, EXAM_MINUTES, INITIAL_TIMER, checkpoints, elapsedMs, fmtClock, isStarted, nextSeg, pause, planTotal, segOrder, start } from './timer'

const MIN = 60_000

it('目安時間の初期値は合計90分で、第1〜5問と見直しを含む', () => {
  expect(planTotal(DEFAULT_PLAN)).toBe(EXAM_MINUTES)
  expect(segOrder(DEFAULT_PLAN)).toEqual([4, 5, 1, 3, 2, 0])
  expect(segOrder({ ...DEFAULT_PLAN, order: 'number' })).toEqual([1, 2, 3, 4, 5, 0])
  expect(checkpoints(DEFAULT_PLAN).map((c) => c.at)).toEqual([12, 25, 40, 65, 80, 90])
})

it('一時停止をはさんでも経過時間が正しい', () => {
  let s = start(INITIAL_TIMER, 0)
  expect(isStarted(s)).toBe(true)
  s = pause(s, 10 * MIN)
  expect(elapsedMs(s, 50 * MIN)).toBe(10 * MIN) // 止めている間は進まない
  s = start(s, 50 * MIN)
  expect(elapsedMs(s, 55 * MIN)).toBe(15 * MIN)
})

it('区間を進めると所要時間が記録され、最後の区間で止まる', () => {
  let s = start(INITIAL_TIMER, 0)
  s = nextSeg(s, 12 * MIN, 3)
  s = nextSeg(s, 30 * MIN, 3)
  expect(s.laps).toEqual([12 * MIN, 18 * MIN])
  expect(s.segIndex).toBe(2)
  s = nextSeg(s, 40 * MIN, 3)
  expect(s.laps).toEqual([12 * MIN, 18 * MIN, 10 * MIN])
  expect(s.runningSince).toBeNull()
  expect(elapsedMs(s, 99 * MIN)).toBe(40 * MIN)
  expect(nextSeg(s, 50 * MIN, 3)).toBe(s)
})

it('時計の表示', () => {
  expect(fmtClock(90 * MIN)).toBe('90:00')
  expect(fmtClock(65_500)).toBe('1:05')
  expect(fmtClock(-61_000)).toBe('+1:01')
})
