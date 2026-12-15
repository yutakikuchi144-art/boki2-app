// 模試用の時間配分タイマー（90分）の計算。画面とは切り離してテストする。
// 経過時間は「開始時刻」から毎回計算するので、画面を閉じたりスリープしたりしてもずれない。

export const EXAM_MINUTES = 90

/** 区間：第1〜5問（1〜5）と見直し（0） */
export type SegId = 0 | 1 | 2 | 3 | 4 | 5

export interface TimerPlan {
  /** 区間ごとの目安（分）。キーは SegId */
  minutes: Record<SegId, number>
  /** 解く順。'kogyo'＝工業（第4・5問）から、'number'＝第1問から */
  order: 'kogyo' | 'number'
}

/**
 * 目安時間の初期値（合計90分）。
 * 工業簿記は得点源で、練習すれば短時間で解けるので先に25分で確保する。
 * 第3問は量が多いので25分、第1問は仕訳5題で1題3分、第2問は残り、最後に10分の見直し。
 */
export const DEFAULT_PLAN: TimerPlan = {
  minutes: { 1: 15, 2: 15, 3: 25, 4: 12, 5: 13, 0: 10 },
  order: 'kogyo',
}

export const SEG_LABEL: Record<SegId, string> = {
  1: '第1問',
  2: '第2問',
  3: '第3問',
  4: '第4問',
  5: '第5問',
  0: '見直し',
}

export const SEG_NOTE: Record<SegId, string> = {
  1: '仕訳5題（20点）',
  2: '連結・株主資本など（20点）',
  3: '決算整理・財務諸表（20点）',
  4: '工業の仕訳・個別原価など（28点）',
  5: '標準原価・CVPなど（12点）',
  0: '空欄と計算の確認',
}

export function segOrder(plan: TimerPlan): SegId[] {
  return plan.order === 'kogyo' ? [4, 5, 1, 3, 2, 0] : [1, 2, 3, 4, 5, 0]
}

export const planTotal = (plan: TimerPlan) => (Object.values(plan.minutes) as number[]).reduce((s, v) => s + v, 0)

export interface TimerState {
  /** 動いているときの再開時刻（ms）。止まっていれば null */
  runningSince: number | null
  /** 止める前までに経過した時間（ms） */
  elapsedBefore: number
  /** いまの区間が始まった時点の経過時間（ms） */
  segStart: number
  /** いま何番目の区間か（segOrder の添字）。全区間が終われば長さと同じ */
  segIndex: number
  /** 終わった区間の所要時間（ms） */
  laps: number[]
}

export const INITIAL_TIMER: TimerState = { runningSince: null, elapsedBefore: 0, segStart: 0, segIndex: 0, laps: [] }

export const elapsedMs = (s: TimerState, now: number) => s.elapsedBefore + (s.runningSince === null ? 0 : now - s.runningSince)

export const isStarted = (s: TimerState) => s.runningSince !== null || s.elapsedBefore > 0 || s.segIndex > 0

export function start(s: TimerState, now: number): TimerState {
  return s.runningSince === null ? { ...s, runningSince: now } : s
}

export function pause(s: TimerState, now: number): TimerState {
  return s.runningSince === null ? s : { ...s, runningSince: null, elapsedBefore: elapsedMs(s, now) }
}

/** いまの区間を終えて次へ。最後の区間なら時計も止める */
export function nextSeg(s: TimerState, now: number, segCount: number): TimerState {
  if (s.segIndex >= segCount) return s
  const e = elapsedMs(s, now)
  const next = { ...s, laps: [...s.laps, e - s.segStart], segStart: e, segIndex: s.segIndex + 1 }
  return next.segIndex >= segCount ? pause(next, now) : next
}

/** ms → 「m:ss」。マイナスは超過として先頭に「+」を付ける */
export function fmtClock(ms: number): string {
  const over = ms < 0
  const sec = Math.floor(Math.abs(ms) / 1000)
  const m = Math.floor(sec / 60)
  const ss = String(sec % 60).padStart(2, '0')
  return `${over ? '+' : ''}${m}:${ss}`
}

/** 区間ごとの「目安までの累計（分）」。何分の時点で次へ進むべきかの目印 */
export function checkpoints(plan: TimerPlan): { seg: SegId; at: number }[] {
  let acc = 0
  return segOrder(plan).map((seg) => {
    acc += plan.minutes[seg]
    return { seg, at: acc }
  })
}
