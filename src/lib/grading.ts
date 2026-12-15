import type { UserLine } from './storage'

export interface AnswerLine {
  side: 'debit' | 'credit'
  account: string
  amount: number
}

export interface LineResult {
  line: AnswerLine
  correct: boolean
  /** 間違えた行に添える「あなたの答え」（同じ側・同じ科目の行があれば金額、なければ null） */
  yours: AnswerLine | null
}

export interface GradeResult {
  allCorrect: boolean
  correctCount: number
  total: number
  lines: LineResult[]
  /** 正解にない、あなたが書いた余分な行 */
  extras: AnswerLine[]
}

/** 同じ側・同じ科目の行は金額を合計して1行にまとめる */
export function mergeLines(lines: readonly AnswerLine[]): AnswerLine[] {
  const map = new Map<string, AnswerLine>()
  for (const l of lines) {
    if (!l.account) continue
    const k = `${l.side}|${l.account}`
    const cur = map.get(k)
    if (cur) cur.amount += l.amount
    else map.set(k, { ...l })
  }
  return [...map.values()]
}

export function totals(lines: readonly UserLine[]) {
  let debit = 0
  let credit = 0
  for (const l of lines) {
    if (l.side === 'debit') debit += l.amount
    else credit += l.amount
  }
  return { debit, credit }
}

/** 採点：行の順番は問わず、（借方/貸方・科目・金額）の組で判定する */
export function grade(answer: readonly AnswerLine[], user: readonly UserLine[]): GradeResult {
  const ans = mergeLines(answer)
  const mine = mergeLines(user.filter((l) => l.account && l.amount > 0))
  const used = new Set<number>()
  const lines: LineResult[] = ans.map((line) => {
    const idx = mine.findIndex((m, i) => !used.has(i) && m.side === line.side && m.account === line.account)
    if (idx >= 0) {
      used.add(idx)
      const m = mine[idx]
      const ok = m.amount === line.amount
      return { line, correct: ok, yours: ok ? null : m }
    }
    return { line, correct: false, yours: null }
  })
  const extras = mine.filter((_, i) => !used.has(i))
  const correctCount = lines.filter((l) => l.correct).length
  return {
    allCorrect: correctCount === lines.length && extras.length === 0,
    correctCount,
    total: lines.length,
    lines,
    extras,
  }
}
