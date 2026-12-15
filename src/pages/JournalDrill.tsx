import { useMemo, useState } from 'react'
import {
  ConfirmModal,
  ExplainCard,
  HintCard,
  JournalAnswer,
  JournalInput,
  Verdict,
  emptyRows,
  frequentAccounts,
  rowsToLines,
  type Row,
} from '../components/DrillParts'
import { BackIcon } from '../components/Icons'
import { CALC_BY_ID } from '../data/calc'
import { TEMPLATE_BY_ID } from '../data/journal'
import { CalcQuestion } from './CalcQuestion'
import { ConsolidationDrill } from './ConsolidationDrill'
import { KessanQuestion } from './KessanQuestion'
import { KESSAN_BY_ID } from '../data/kessan'
import { CONS_ID } from '../data/consolidation'
import type { Generated, JournalTemplate } from '../data/journal/types'
import { dateKey } from '../lib/dates'
import { yen } from '../lib/format'
import { grade, mergeLines, totals, type GradeResult } from '../lib/grading'
import { applyResult } from '../lib/review'
import { createRng, randomSeed } from '../lib/rng'
import { href, navigate } from '../lib/router'
import { kessanQueue, mixQueue, quickQueue, reviewQueue, topicQueue, type QueueItem } from '../lib/stats'
import { getData, updateData, type Attempt } from '../lib/storage'

export type DrillMode = 'topic' | 'review' | 'quick' | 'mix' | 'kogyo' | 'kessan'

const MODE_LABEL: Record<DrillMode, string> = {
  topic: '論点別',
  review: '今日の復習',
  quick: '5分モード',
  mix: 'ミックス（商業）',
  kogyo: 'ミックス（工業仕訳）',
  kessan: '決算整理ミックス',
}

function buildQueue(mode: DrillMode, tag: string | undefined): QueueItem[] {
  const r = createRng(randomSeed())
  const data = getData()
  switch (mode) {
    case 'review':
      return reviewQueue(data, r)
    case 'quick':
      return quickQueue(data, r)
    case 'mix':
      return mixQueue(r, 10, '商業')
    case 'kogyo':
      return mixQueue(r, 10, '工業')
    case 'kessan':
      return kessanQueue(r)
    default:
      return topicQueue(tag ?? '', r)
  }
}

export function JournalDrill({ mode, tag }: { mode: DrillMode; tag?: string }) {
  const [queue] = useState(() => buildQueue(mode, tag))
  const [index, setIndex] = useState(0)
  const [log, setLog] = useState<boolean[]>([])
  const title = mode === 'topic' ? (tag ?? '') : MODE_LABEL[mode]

  if (queue.length === 0) {
    return (
      <div className="stack">
        <DrillHeader title={title} index={0} total={0} />
        <div className="card">
          {mode === 'review' ? (
            <>
              <h2>今日の復習はありません</h2>
              <p className="sub">間違えた問題は、翌日・3日後・7日後・14日後にここへ戻ってきます。</p>
              <a className="btn btn-ai" href={href('/drill/journal', { mode: 'mix' })}>
                ミックスで10問解く
              </a>
            </>
          ) : (
            <>
              <h2>問題が見つかりません</h2>
              <a className="btn" href={href('/drill')}>
                ドリル一覧へ
              </a>
            </>
          )}
        </div>
      </div>
    )
  }

  if (index >= queue.length) {
    const ok = log.filter(Boolean).length
    return (
      <div className="stack">
        <DrillHeader title={title} index={queue.length} total={queue.length} />
        <div className="card">
          <h2>おつかれさまでした</h2>
          <p className="num" style={{ fontSize: 28, fontWeight: 700, margin: '4px 0' }}>
            {queue.length}問中 {ok}問 正解
          </p>
          {ok < queue.length && <p className="sub">間違えた{queue.length - ok}問は復習リストに入りました。明日もう一度出題します。</p>}
        </div>
        <div className="primary-bar">
          <a className="btn btn-ai" href={href('/')}>
            ホームへ戻る
          </a>
        </div>
      </div>
    )
  }

  const item = queue[index]
  const onDone = (ok: boolean) => {
    setLog((l) => [...l, ok])
    setIndex((i) => i + 1)
    window.scrollTo(0, 0)
  }
  const calc = CALC_BY_ID.get(item.qid)
  if (calc) {
    return (
      <CalcQuestion
        key={`${index}-${item.qid}`}
        title={title}
        index={index}
        total={queue.length}
        tpl={calc}
        seed={item.seed}
        reviewMode={mode === 'review'}
        onDone={onDone}
      />
    )
  }
  const kessan = KESSAN_BY_ID.get(item.qid)
  if (kessan) {
    return (
      <KessanQuestion
        key={`${index}-${item.qid}`}
        title={title}
        index={index}
        total={queue.length}
        tpl={kessan}
        seed={item.seed}
        reviewMode={mode === 'review'}
        onDone={onDone}
      />
    )
  }
  if (item.qid === CONS_ID) {
    return <ConsolidationDrill key={`${index}-${item.qid}`} embedded={{ title, index, total: queue.length, seed: item.seed, onDone }} />
  }
  const tpl = TEMPLATE_BY_ID.get(item.qid)!
  return (
    <Question
      key={`${index}-${item.qid}`}
      mode={mode}
      title={title}
      index={index}
      total={queue.length}
      tpl={tpl}
      seed={item.seed}
      onDone={onDone}
    />
  )
}

export function DrillHeader({ title, index, total }: { title: string; index: number; total: number }) {
  return (
    <div>
      <div className="row">
        <button className="btn btn-ghost" style={{ paddingLeft: 0 }} onClick={() => history.length > 1 ? history.back() : navigate('/drill')}>
          <BackIcon />
          戻る
        </button>
        <span className="spacer" />
        <b>{title}</b>
        <span className="spacer" />
        <span className="num sub" aria-label="進捗">
          {total ? `${Math.min(index + 1, total)} / ${total}` : ''}
        </span>
      </div>
      {total > 0 && (
        <div className="progress" style={{ marginTop: 6 }}>
          <div style={{ width: `${(Math.min(index, total) / total) * 100}%` }} />
        </div>
      )}
    </div>
  )
}

interface QProps {
  mode: DrillMode
  title: string
  index: number
  total: number
  tpl: JournalTemplate
  seed: number
  onDone: (correct: boolean) => void
}

function Question({ mode, title, index, total, tpl, seed, onDone }: QProps) {
  const q: Generated = useMemo(() => tpl.generate(createRng(seed)), [tpl, seed])
  const frequent = useMemo(() => frequentAccounts(q.lines, q.confusables, seed), [q, seed])
  const [rows, setRows] = useState<Row[]>(emptyRows)
  const [confirm, setConfirm] = useState<null | 'unbalanced' | 'empty'>(null)
  const [result, setResult] = useState<{ g: GradeResult; message: string } | null>(null)

  const userLines = rowsToLines(rows)
  const sum = totals(userLines)

  const submit = (force = false) => {
    if (!force) {
      if (userLines.length === 0) return setConfirm('empty')
      if (sum.debit !== sum.credit) return setConfirm('unbalanced')
    }
    setConfirm(null)
    const g = grade(q.lines, userLines)
    const message = recordAttempt({ qid: tpl.id, topic: tpl.topic, seed, correct: g.allCorrect, extra: g.allCorrect ? {} : { userLines } })
    setResult({ g, message })
    window.scrollTo(0, 0)
  }

  const problem = (
    <div className="card left">
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
        <span className="tag">{tpl.topic}</span>
        <span className="sub small">
          {tpl.exam}・{tpl.title}
        </span>
      </div>
      <div className="question-text">{q.text}</div>
    </div>
  )

  if (result) {
    const { g, message } = result
    return (
      <div className="stack">
        <DrillHeader title={title} index={index} total={total} />
        <div className="card">
          <Verdict ok={g.allCorrect} correct={g.correctCount} total={mergeLines(q.lines).length} unit="行" />
          <div className="section-title" style={{ marginTop: 12 }}>
            正解の仕訳
          </div>
          <JournalAnswer answer={q.lines} g={g} />
        </div>
        <ExplainCard why={q.why} calc={q.calc} topic={tpl.topic} whyTitle="なぜその科目か" />
        {(message || (!g.allCorrect && mode !== 'review')) && <div className={`notice${g.allCorrect ? '' : ' warn'}`}>{message}</div>}
        {problem}
        <div className="primary-bar">
          <button className="btn btn-ai" onClick={() => onDone(g.allCorrect)}>
            {index + 1 >= total ? '結果を見る' : '次の問題'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <DrillHeader title={title} index={index} total={total} />
      <div className="drill-layout">
        {problem}
        <div className="stack">
          <JournalInput rows={rows} setRows={setRows} frequent={frequent} />
          <HintCard hints={q.hints} />
        </div>
      </div>

      <div className="primary-bar">
        <button className="btn btn-ai" onClick={() => submit()}>
          答え合わせ
        </button>
      </div>

      {confirm === 'empty' && (
        <ConfirmModal
          title="まだ何も入力されていません"
          body="分からなくても、まず自分で考えた仕訳を書いてから答え合わせをすると記憶に残りやすくなります。"
          okLabel="このまま答えを見る"
          onOk={() => submit(true)}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === 'unbalanced' && (
        <ConfirmModal
          title="貸借が一致していません"
          body={
            <span className="num">
              借方 {yen(sum.debit)} ／ 貸方 {yen(sum.credit)}（差額 {yen(Math.abs(sum.debit - sum.credit))}）
            </span>
          }
          okLabel="このまま採点"
          onOk={() => submit(true)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  )
}

/** 解答を記録し、復習リストを更新する。復習メッセージを返す */
export function recordAttempt(o: { qid: string; topic: string; seed: number; correct: boolean; review?: boolean; extra?: Partial<Attempt> }): string {
  const today = dateKey()
  let message = ''
  updateData((d) => {
    let review = d.review
    if (o.review !== false) {
      const upd = applyResult(d.review, o.qid, o.correct, today)
      message = upd.message
      review = upd.map
    }
    return {
      ...d,
      review,
      attempts: [
        ...d.attempts,
        { qid: o.qid, topic: o.topic, at: new Date().toISOString(), day: today, correct: o.correct, seed: o.seed, ...(o.extra ?? {}) },
      ],
    }
  })
  return message
}
