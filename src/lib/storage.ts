// 保存処理はこのファイル1か所にまとめる。
// 今は localStorage に保存。将来 Supabase 等で自動同期するときは、
// StorageBackend を差し替えるだけで済むようにしてある。
import { useSyncExternalStore } from 'react'
import { DEFAULT_OBSIDIAN, type ObsidianSettings } from './obsidian'
import type { ReviewMap } from './review'
import { DEFAULT_PLAN, INITIAL_TIMER, type TimerPlan, type TimerState } from './timer'

export interface UserLine {
  side: 'debit' | 'credit'
  account: string
  amount: number
}

export interface Attempt {
  qid: string
  topic: string
  /** ISO日時 */
  at: string
  /** 'YYYY-MM-DD'（現地時刻） */
  day: string
  correct: boolean
  /** 出題時の乱数シード（同じ数字の問題を再現できる） */
  seed: number
  /** 間違えたときだけ自分の答えを残す（Markdown書き出し用） */
  userLines?: UserLine[]
  /** 計算ドリルで間違えたときの自分の答え */
  userAnswers?: { id: string; value: number | null; dir?: 'fav' | 'unfav' }[]
}

export interface Settings {
  dark: boolean
  obsidian: ObsidianSettings
  /** 模試タイマーの目安時間と解く順 */
  timerPlan: TimerPlan
}

export interface AppData {
  schema: 1
  attempts: Attempt[]
  review: ReviewMap
  settings: Settings
}

export const MAX_ATTEMPTS = 20000

export function emptyData(): AppData {
  return {
    schema: 1,
    attempts: [],
    review: {},
    settings: { dark: false, obsidian: { ...DEFAULT_OBSIDIAN, noteMap: {} }, timerPlan: { ...DEFAULT_PLAN, minutes: { ...DEFAULT_PLAN.minutes } } },
  }
}

export interface StorageBackend {
  load(): string | null
  save(json: string): void
}

const KEY = 'boki2-app/data'

const localBackend: StorageBackend = {
  load: () => {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  save: (json) => {
    try {
      localStorage.setItem(KEY, json)
    } catch {
      // 容量超過などは無視（記録が残らないだけで、アプリは動く）
    }
  },
}

/** 読み込んだJSONを検証し、足りない項目を初期値で補う */
export function normalize(raw: unknown): AppData {
  const base = emptyData()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<AppData>
  return {
    schema: 1,
    attempts: Array.isArray(r.attempts) ? r.attempts.filter((a) => a && typeof a.qid === 'string') : [],
    review: r.review && typeof r.review === 'object' ? r.review : {},
    settings: {
      dark: !!r.settings?.dark,
      obsidian: { ...base.settings.obsidian, ...(r.settings?.obsidian ?? {}) },
      timerPlan: normalizePlan(r.settings?.timerPlan),
    },
  }
}

function normalizePlan(p: Partial<TimerPlan> | undefined): TimerPlan {
  const minutes = { ...DEFAULT_PLAN.minutes }
  for (const k of [0, 1, 2, 3, 4, 5] as const) {
    const v = p?.minutes?.[k]
    if (typeof v === 'number' && v >= 0 && v <= 90) minutes[k] = Math.round(v)
  }
  return { minutes, order: p?.order === 'number' ? 'number' : 'kogyo' }
}

let backend: StorageBackend = localBackend
let cache: AppData | null = null
const listeners = new Set<() => void>()

export function setBackend(b: StorageBackend) {
  backend = b
  cache = null
}

export function getData(): AppData {
  if (!cache) {
    const json = backend.load()
    try {
      cache = normalize(json ? JSON.parse(json) : null)
    } catch {
      cache = emptyData()
    }
  }
  return cache
}

export function updateData(fn: (d: AppData) => AppData) {
  const next = fn(getData())
  if (next.attempts.length > MAX_ATTEMPTS) next.attempts = next.attempts.slice(-MAX_ATTEMPTS)
  cache = next
  backend.save(JSON.stringify(next))
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, getData, getData)
}

/** 記録の書き出し（PC⇔スマホの手動移行用） */
export function exportJson(): string {
  return JSON.stringify({ app: 'boki2-app', exportedAt: new Date().toISOString(), data: getData() }, null, 2)
}

/** 記録の読み込み。成功したら件数を返す */
export function importJson(text: string): { attempts: number; review: number } {
  const parsed = JSON.parse(text)
  const data = normalize(parsed?.data ?? parsed)
  updateData(() => data)
  return { attempts: data.attempts.length, review: Object.keys(data.review).length }
}

// ---------- 模試タイマーの進行状況（記録とは別に、この端末だけに保存） ----------

const TIMER_KEY = 'boki2-app/timer'

export function loadTimer(): TimerState {
  try {
    const raw = JSON.parse(localStorage.getItem(TIMER_KEY) ?? 'null')
    if (raw && typeof raw.elapsedBefore === 'number' && Array.isArray(raw.laps)) return { ...INITIAL_TIMER, ...raw }
  } catch {
    // 壊れていたら最初から
  }
  return INITIAL_TIMER
}

export function saveTimer(s: TimerState) {
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(s))
  } catch {
    // 保存できなくてもタイマーは動く
  }
}
