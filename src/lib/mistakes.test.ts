import { expect, it } from 'vitest'
import { mistakesMarkdown, pickMistakes, rebuild } from './mistakes'
import type { Attempt } from './storage'

const a = (qid: string, topic: string, day: string, extra: Partial<Attempt> = {}): Attempt => ({
  qid, topic, day, at: `${day}T09:00:00.000Z`, correct: false, seed: 42, ...extra,
})

it('すべての種類の問題を記録から作り直せる', () => {
  for (const id of ['lease-start-gross', 'calc-var-dm', 'k-cogs-shiire', 'cons-s2', 'cons-s1']) {
    const q = rebuild(id, 7)
    expect(q, id).not.toBeNull()
  }
  expect(rebuild('no-such-id', 1)).toBeNull()
})

it('期間で絞り込み、同じ問題・同じ数字は1回にまとめる', () => {
  const list = [
    a('lease-start-gross', 'リース', '2026-12-01'),
    a('lease-start-gross', 'リース', '2026-12-14'),
    a('lease-start-gross', 'リース', '2026-12-14', { seed: 43 }),
    a('k-cogs-shiire', '売上原価', '2026-12-15', { correct: true }),
  ]
  expect(pickMistakes(list, 7, '2026-12-15')).toHaveLength(2)
  expect(pickMistakes(list, 'all', '2026-12-15')).toHaveLength(2)
  expect(pickMistakes(list, 30, '2026-12-15').map((x) => x.day)).toEqual(['2026-12-14', '2026-12-14'])
})

it('論点ごとの見出し・問題文・自分の答え・正解・解説・日付を含むMarkdownになる', () => {
  const { markdown, count } = mistakesMarkdown(
    [
      a('k-cogs-shiire', '売上原価', '2026-12-14', {
        userLines: [{ side: 'debit', account: '仕入', amount: 1 }],
        userAnswers: [{ id: 'cogs', value: 123 }],
      }),
      a('lease-start-gross', 'リース', '2026-12-15'),
    ],
    7,
    '2026-12-15',
  )
  expect(count).toBe(2)
  expect(markdown).toContain('# 簿記2級 間違えた問題（直近7日・2026-12-15 書き出し）')
  expect(markdown).toContain('## リース')
  expect(markdown).toContain('## 売上原価')
  // 仕訳ドリルの論点が決算整理より先
  expect(markdown.indexOf('## リース')).toBeLessThan(markdown.indexOf('## 売上原価'))
  expect(markdown).toContain('### 2026-12-14')
  expect(markdown).toContain('**自分の答え**')
  expect(markdown).toContain('| 仕入 | 1 |')
  expect(markdown).toContain('P/L 売上原価：123円')
  expect(markdown).toContain('**正解の仕訳**')
  expect(markdown).toContain('**正解の金額**')
  expect(markdown).toContain('**解説**')
  expect(markdown).not.toMatch(/undefined|NaN/)
})

it('間違いがなければその旨を書く', () => {
  expect(mistakesMarkdown([], 7, '2026-12-15')).toEqual({ markdown: expect.stringContaining('間違えた問題はありません'), count: 0 })
})
