import { addDays } from './dates'

/** 間違えた問題の再出題間隔（日）：翌日 → 3日後 → 7日後 → 14日後 */
export const REVIEW_INTERVALS = [1, 3, 7, 14] as const

export interface ReviewItem {
  qid: string
  /** 0〜3。REVIEW_INTERVALS の何番目の間隔で待っているか */
  stage: number
  /** 次に出題する日 'YYYY-MM-DD' */
  due: string
}

export type ReviewMap = Record<string, ReviewItem>

export interface ReviewUpdate {
  map: ReviewMap
  message: string
}

/**
 * 解答結果で復習リストを更新する（元の map は変更しない）。
 * - 不正解：段階を最初に戻し、翌日に出題
 * - 復習日以降に正解：次の段階へ。最後の段階（14日後）で正解したら卒業（リストから外す）
 * - 復習日前の正解・リストにない問題の正解：何もしない
 */
export function applyResult(map: ReviewMap, qid: string, correct: boolean, today: string): ReviewUpdate {
  const next = { ...map }
  const cur = map[qid]
  if (!correct) {
    next[qid] = { qid, stage: 0, due: addDays(today, REVIEW_INTERVALS[0]) }
    return { map: next, message: '復習リストに入れました（明日もう一度出題）' }
  }
  if (!cur) return { map: next, message: '' }
  if (cur.due > today) return { map: next, message: '' }
  const stage = cur.stage + 1
  if (stage >= REVIEW_INTERVALS.length) {
    delete next[qid]
    return { map: next, message: '復習完了：この問題は復習リストから外れました' }
  }
  const days = REVIEW_INTERVALS[stage]
  next[qid] = { qid, stage, due: addDays(today, days) }
  return { map: next, message: `次の復習は${days}日後です` }
}

export function dueItems(map: ReviewMap, today: string): ReviewItem[] {
  return Object.values(map)
    .filter((it) => it.due <= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
}
