// 間違えた問題を Markdown に書き出す（Obsidian に貼る・保存する用）。
// 記録には「問題ID＋乱数シード」が残っているので、同じ数字の問題をここで作り直す。
import { CALC_BY_ID } from '../data/calc'
import type { CalcField } from '../data/calc/types'
import { makeScenario } from '../data/consolidation'
import { TEMPLATE_BY_ID } from '../data/journal'
import { KESSAN_BY_ID } from '../data/kessan'
import { DIR_LABEL, type Dir } from './costing'
import { addDays, dateKey } from './dates'
import { createRng } from './rng'
import { ALL_TOPICS } from './stats'
import type { Attempt, UserLine } from './storage'

interface Rebuilt {
  title: string
  text: string
  table?: [string, string][]
  lines?: UserLine[]
  fields?: CalcField[]
  why: string
  calc: string[]
}

/** 記録から問題を作り直す。問題が見つからなければ null */
export function rebuild(qid: string, seed: number): Rebuilt | null {
  const r = () => createRng(seed)
  const j = TEMPLATE_BY_ID.get(qid)
  if (j) {
    const q = j.generate(r())
    return { title: `${j.exam}・${j.title}`, text: q.text, lines: q.lines, why: q.why, calc: q.calc }
  }
  const c = CALC_BY_ID.get(qid)
  if (c) {
    const q = c.generate(r())
    return { title: `${c.exam}・${c.title}`, text: `${q.text}（端数処理：${q.rounding}）`, table: q.table, fields: q.fields, why: q.why, calc: q.calc }
  }
  const k = KESSAN_BY_ID.get(qid)
  if (k) {
    const q = k.generate(r())
    return { title: `${k.exam}・${k.title}`, text: q.text, table: q.table, lines: q.lines, fields: q.fields, why: q.why, calc: q.calc }
  }
  if (qid.startsWith('cons-s')) {
    const sc = makeScenario(r())
    const st = sc.steps.find((s) => s.id === qid)
    if (!st) return null
    return {
      title: `第2問・連結 ステップ${st.circle + 1}：${st.title}`,
      text: `${sc.text}\n\n${st.instruction}`,
      table: sc.table,
      lines: st.lines,
      fields: st.fields,
      why: st.why,
      calc: st.calc,
    }
  }
  return null
}

const n = (v: number) => v.toLocaleString('ja-JP')
const dirText = (f: CalcField, d: Dir) => (f.dirLabels ? f.dirLabels[d === 'fav' ? 0 : 1] : DIR_LABEL[d])
const fieldValue = (f: CalcField, value: number | null | undefined, dir?: Dir) =>
  [f.answer === undefined ? '' : value == null ? '（未回答）' : `${n(value)}${f.unit}`, f.dir ? (dir ? dirText(f, dir) : '（未選択）') : '']
    .filter(Boolean)
    .join(' ')

function journalTable(lines: readonly UserLine[]): string[] {
  const d = lines.filter((l) => l.side === 'debit')
  const c = lines.filter((l) => l.side === 'credit')
  const rows = ['| 借方 | 金額 | 貸方 | 金額 |', '| --- | ---: | --- | ---: |']
  for (let i = 0; i < Math.max(d.length, c.length); i++) {
    rows.push(`| ${d[i]?.account ?? ''} | ${d[i] ? n(d[i].amount) : ''} | ${c[i]?.account ?? ''} | ${c[i] ? n(c[i].amount) : ''} |`)
  }
  return rows
}

const quote = (s: string) => s.split('\n').map((l) => `> ${l}`)

function attemptMarkdown(a: Attempt, q: Rebuilt): string[] {
  const out = [`### ${a.day}　${q.title}`, '', ...quote(q.text)]
  if (q.table?.length) out.push('', '| 資料 | |', '| --- | --- |', ...q.table.map(([k, v]) => `| ${k} | ${v} |`))
  out.push('', '**自分の答え**', '')
  const mine: string[] = []
  if (q.lines) mine.push(...(a.userLines?.length ? journalTable(a.userLines) : ['（仕訳なし）']))
  if (q.fields) {
    if (q.lines) mine.push('')
    const ua = new Map((a.userAnswers ?? []).map((x) => [x.id, x]))
    mine.push(...q.fields.map((f) => `- ${f.label}：${fieldValue(f, ua.get(f.id)?.value, ua.get(f.id)?.dir)}`))
  }
  out.push(...mine, '')
  if (q.lines) out.push('**正解の仕訳**', '', ...journalTable(q.lines), '')
  if (q.fields) out.push('**正解の金額**', '', ...q.fields.map((f) => `- ${f.label}：${fieldValue(f, f.answer, f.dir)}`), '')
  out.push('**解説**', '', q.why, '', ...q.calc.map((c) => `- ${c}`), '')
  return out
}

export type MistakeRange = 7 | 30 | 'all'

/** 期間内の間違えた問題（同じ問題・同じ数字は最新の1回だけ） */
export function pickMistakes(attempts: readonly Attempt[], range: MistakeRange, today = dateKey()): Attempt[] {
  const from = range === 'all' ? '' : addDays(today, -(range - 1))
  const latest = new Map<string, Attempt>()
  for (const a of attempts) {
    if (a.correct || a.day < from) continue
    latest.set(`${a.qid}#${a.seed}`, a)
  }
  return [...latest.values()]
}

export function mistakesMarkdown(attempts: readonly Attempt[], range: MistakeRange, today = dateKey()): { markdown: string; count: number } {
  const list = pickMistakes(attempts, range, today)
  const order = new Map(ALL_TOPICS.map((t, i) => [t.topic, i]))
  const byTopic = new Map<string, Attempt[]>()
  for (const a of list) byTopic.set(a.topic, [...(byTopic.get(a.topic) ?? []), a])
  const topics = [...byTopic.keys()].sort((x, y) => (order.get(x) ?? 999) - (order.get(y) ?? 999))
  const label = range === 'all' ? 'すべての期間' : `直近${range}日`
  const out = [`# 簿記2級 間違えた問題（${label}・${today} 書き出し）`, '']
  let count = 0
  for (const topic of topics) {
    const items = byTopic.get(topic)!.sort((x, y) => x.at.localeCompare(y.at))
    const blocks = items.flatMap((a) => {
      const q = rebuild(a.qid, a.seed)
      if (!q) return []
      count++
      return attemptMarkdown(a, q)
    })
    if (blocks.length) out.push(`## ${topic}`, '', ...blocks)
  }
  if (!count) out.push('この期間に間違えた問題はありません。', '')
  return { markdown: out.join('\n'), count }
}
