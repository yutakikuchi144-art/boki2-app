import { CALC_BY_ID, CALC_TEMPLATES, CALC_TOPICS } from '../data/calc'
import { CONS_ID, CONS_TOPIC } from '../data/consolidation'
import { JOURNAL_TEMPLATES, JOURNAL_TOPICS, TEMPLATE_BY_ID } from '../data/journal'
import { KESSAN_BY_ID, KESSAN_TEMPLATES, KESSAN_TOPICS } from '../data/kessan'
import { addDays, dateKey } from './dates'
import type { Rng } from './rng'
import { dueItems } from './review'
import type { AppData, Attempt } from './storage'

/** ホームの「仕上がり度」で表示する4分類 */
export const CATEGORIES = ['工業簿記', '仕訳', '決算整理', '連結'] as const
export type Category = (typeof CATEGORIES)[number]

export const TARGET_RATE = 0.8

export type TopicKind = 'journal' | 'calc' | 'kessan' | 'cons'

/** すべてのドリルの論点の一覧 */
export const ALL_TOPICS: { topic: string; group: '商業' | '工業'; kind: TopicKind; count: number }[] = [
  ...JOURNAL_TOPICS.map((t) => ({ ...t, kind: 'journal' as const })),
  ...CALC_TOPICS.map((t) => ({ ...t, kind: 'calc' as const })),
  ...KESSAN_TOPICS.map((t) => ({ ...t, kind: 'kessan' as const })),
  { topic: CONS_TOPIC, group: '商業' as const, kind: 'cons' as const, count: 1 },
]

const ALL_IDS: { id: string; topic: string }[] = [...JOURNAL_TEMPLATES, ...CALC_TEMPLATES, ...KESSAN_TEMPLATES]
const idsOfTopic = (topic: string) => ALL_IDS.filter((t) => t.topic === topic).map((t) => t.id)
/** パターンが少なく、数字を変えて繰り返す論点 */
const isRepeatTopic = (topic: string) => CALC_TOPICS.some((t) => t.topic === topic) || KESSAN_TOPICS.some((t) => t.topic === topic)

/** 復習やキューで出題できる問題ID */
export const isDrillQid = (qid: string) => TEMPLATE_BY_ID.has(qid) || CALC_BY_ID.has(qid) || KESSAN_BY_ID.has(qid) || qid === CONS_ID

export function categoryOfQid(qid: string): Category | null {
  if (CALC_BY_ID.has(qid)) return '工業簿記'
  if (KESSAN_BY_ID.has(qid)) return '決算整理'
  if (qid.startsWith('cons-')) return '連結'
  const t = TEMPLATE_BY_ID.get(qid)
  if (t) return t.group === '工業' ? '工業簿記' : '仕訳'
  return null
}

export interface Rate {
  correct: number
  total: number
  rate: number | null
}

function rateOf(list: Attempt[]): Rate {
  const total = list.length
  const correct = list.filter((a) => a.correct).length
  return { correct, total, rate: total ? correct / total : null }
}

/** 分類ごとの正答率（直近50回） */
export function categoryRates(data: AppData): Record<Category, Rate> {
  const out = {} as Record<Category, Rate>
  for (const c of CATEGORIES) {
    out[c] = rateOf(data.attempts.filter((a) => categoryOfQid(a.qid) === c).slice(-50))
  }
  return out
}

/** 論点ごとの正答率（直近20回） */
export function topicRates(data: AppData): { topic: string; group: string; r: Rate }[] {
  return ALL_TOPICS.map(({ topic, group }) => ({
    topic,
    group,
    r: rateOf(data.attempts.filter((a) => a.topic === topic).slice(-20)),
  }))
}

/** 連続学習日数（今日まだ解いていなければ昨日までの連続） */
export function streak(data: AppData, today = dateKey()): number {
  const days = new Set(data.attempts.map((a) => a.day))
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export interface QueueItem {
  qid: string
  seed: number
}

const seedOf = (r: Rng) => r.int(1, 2 ** 30)

export function reviewQueue(data: AppData, r: Rng, today = dateKey()): QueueItem[] {
  const ids = dueItems(data.review, today)
    .map((x) => x.qid)
    .filter(isDrillQid)
  return r.shuffle(ids).map((qid) => ({ qid, seed: seedOf(r) }))
}

export function topicQueue(topic: string, r: Rng, max = 10): QueueItem[] {
  const ids = idsOfTopic(topic)
  if (!isRepeatTopic(topic)) return r.shuffle(ids).slice(0, max).map((qid) => ({ qid, seed: seedOf(r) }))
  // 計算ドリル・決算整理はパターンが少ないので、数字を変えながら5問（同じパターンが続かないよう順に回す）
  const order = r.shuffle(ids)
  return Array.from({ length: Math.min(5, max) }, (_, i) => ({ qid: order[i % order.length], seed: seedOf(r) }))
}

/** 決算整理ミックス：全パターンから8問 */
export function kessanQueue(r: Rng, n = 8): QueueItem[] {
  return r.shuffle(KESSAN_TEMPLATES.map((t) => t.id)).slice(0, n).map((qid) => ({ qid, seed: seedOf(r) }))
}

export function mixQueue(r: Rng, n = 10, group?: '商業' | '工業'): QueueItem[] {
  const ids = JOURNAL_TEMPLATES.filter((t) => !group || t.group === group).map((t) => t.id)
  return r.shuffle(ids).slice(0, n).map((qid) => ({ qid, seed: seedOf(r) }))
}

/** 5分モード：正答率の低い論点から5問（論点はシャッフルして混ぜる） */
export function quickQueue(data: AppData, r: Rng, n = 5): QueueItem[] {
  const rates = topicRates(data).filter((x) => x.topic !== CONS_TOPIC)
  // 正答率の低い順 → 未学習の論点（シャッフル）の順に並べる
  const attempted = rates.filter((x) => x.r.total > 0).sort((a, b) => (a.r.rate ?? 0) - (b.r.rate ?? 0))
  const fresh = r.shuffle(rates.filter((x) => x.r.total === 0))
  const ordered = [...attempted, ...fresh].map((x) => x.topic)
  const focus = attempted.length ? ordered.slice(0, 3) : ordered.slice(0, n)
  const picked: string[] = []
  const tryPick = (topic: string) => {
    const cands = idsOfTopic(topic).filter((id) => !picked.includes(id))
    if (cands.length) picked.push(r.pick(cands))
  }
  for (let i = 0; picked.length < n && i < n * 3; i++) tryPick(focus[i % focus.length])
  for (const topic of ordered) if (picked.length < n) tryPick(topic)
  return r.shuffle(picked).map((qid) => ({ qid, seed: seedOf(r) }))
}

/** 今日の復習の内訳（仕訳・工業・決算） */
export function reviewBreakdown(data: AppData, today = dateKey()) {
  const due = dueItems(data.review, today)
  let journal = 0
  let kogyo = 0
  let kessan = 0
  let cons = 0
  for (const it of due) {
    const c = categoryOfQid(it.qid)
    if (c === '工業簿記') kogyo++
    else if (c === '仕訳') journal++
    else if (c === '決算整理') kessan++
    else if (c === '連結') cons++
  }
  return { total: journal + kogyo + kessan + cons, journal, kogyo, kessan, cons }
}
