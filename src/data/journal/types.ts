import type { Rng } from '../../lib/rng'

export type Side = 'debit' | 'credit'
export interface Line {
  side: Side
  account: string
  amount: number
}

export interface Generated {
  /** 問題文 */
  text: string
  /** 正解の仕訳 */
  lines: Line[]
  /** 段階的なヒント（1つ目は方針、2つ目は計算の入口など） */
  hints: string[]
  /** なぜその科目になるか */
  why: string
  /** 金額の出し方（1行ずつ） */
  calc: string[]
  /** 「よく使う」に混ぜる紛らわしい科目 */
  confusables?: string[]
}

export type Group = '商業' | '工業'

export interface JournalTemplate {
  id: string
  topic: string
  group: Group
  /** 本試験のどの問題の練習か */
  exam: '第1問' | '第4問'
  /** 出題区分表の版（2026年度まで適用の区分表に準拠） */
  rangeVersion: '2026'
  /** 小見出し（例：200%定率法の期中売却） */
  title: string
  generate: (r: Rng) => Generated
}

/** 仕訳を書きやすくするヘルパー：j([['備品', 100]], [['当座預金', 100]]) */
export function j(debits: [string, number][], credits: [string, number][]): Line[] {
  return [
    ...debits.filter(([, a]) => a !== 0).map(([account, amount]) => ({ side: 'debit' as const, account, amount })),
    ...credits.filter(([, a]) => a !== 0).map(([account, amount]) => ({ side: 'credit' as const, account, amount })),
  ]
}

export function t(
  topic: string,
  group: Group,
  exam: '第1問' | '第4問',
  defs: { id: string; title: string; generate: (r: Rng) => Generated }[],
): JournalTemplate[] {
  return defs.map((d) => ({ ...d, topic, group, exam, rangeVersion: '2026' }))
}

/** 金額を「1,234円」の形で */
export const y = (n: number) => `${n.toLocaleString('ja-JP')}円`
