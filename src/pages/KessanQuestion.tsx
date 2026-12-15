import { useMemo, useState } from 'react'
import {
  ConfirmModal,
  ExplainCard,
  FieldInputs,
  FieldResults,
  GivenTable,
  HintCard,
  JournalAnswer,
  JournalInput,
  Verdict,
  emptyRows,
  filledCount,
  frequentAccounts,
  rowsToLines,
  useFieldInputs,
  type Row,
} from '../components/DrillParts'
import { RefreshIcon } from '../components/Icons'
import type { KessanTemplate } from '../data/kessan/types'
import { gradeCalc, type CalcGrade } from '../lib/calcGrading'
import { yen } from '../lib/format'
import { grade, mergeLines, totals, type GradeResult } from '../lib/grading'
import { createRng, randomSeed } from '../lib/rng'
import { DrillHeader, recordAttempt } from './JournalDrill'

interface Props {
  title: string
  index: number
  total: number
  tpl: KessanTemplate
  seed: number
  reviewMode: boolean
  onDone: (correct: boolean) => void
}

const KESSAN_COMMON = ['繰越商品', '仕入', '売上原価', '貸倒引当金', '減価償却費', '未払法人税等', '法人税等調整額']

export function KessanQuestion({ title, index, total, tpl, seed: initialSeed, reviewMode, onDone }: Props) {
  const [seed, setSeed] = useState(initialSeed)
  const q = useMemo(() => tpl.generate(createRng(seed)), [tpl, seed])
  const frequent = useMemo(() => frequentAccounts(q.lines, q.confusables, seed, KESSAN_COMMON), [q, seed])
  const [rows, setRows] = useState<Row[]>(emptyRows)
  const { inputs, setInput, reset } = useFieldInputs()
  const [confirm, setConfirm] = useState<null | 'unbalanced' | 'empty'>(null)
  const [result, setResult] = useState<{ jg: GradeResult; fg: CalcGrade; message: string } | null>(null)

  const userLines = rowsToLines(rows)
  const sum = totals(userLines)
  const filled = filledCount(q.fields, inputs)

  const changeNumbers = () => {
    setSeed(randomSeed())
    setRows(emptyRows())
    reset()
  }

  const submit = (force = false) => {
    if (!force) {
      if (userLines.length === 0 || filled < q.fields.length) return setConfirm('empty')
      if (sum.debit !== sum.credit) return setConfirm('unbalanced')
    }
    setConfirm(null)
    const jg = grade(q.lines, userLines)
    const fg = gradeCalc(q.fields, inputs)
    const correct = jg.allCorrect && fg.allCorrect
    const message = recordAttempt({
      qid: tpl.id,
      topic: tpl.topic,
      seed,
      correct,
      extra: correct ? {} : { userLines, userAnswers: fg.results.map((r) => ({ id: r.field.id, value: r.value, dir: r.dir })) },
    })
    setResult({ jg, fg, message })
    window.scrollTo(0, 0)
  }

  const problem = (
    <div className="card left">
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
        <span className="tag">{tpl.topic}</span>
        <span className="sub small">
          {tpl.exam}・{tpl.title}
        </span>
        <span className="spacer" />
        {!result && (
          <button className="btn btn-small" onClick={changeNumbers}>
            <RefreshIcon />
            数字を変える
          </button>
        )}
      </div>
      <div className="question-text">{q.text}</div>
      <GivenTable rows={q.table} />
    </div>
  )

  if (result) {
    const { jg, fg, message } = result
    const ok = jg.allCorrect && fg.allCorrect
    const lineCount = mergeLines(q.lines).length
    return (
      <div className="stack">
        <DrillHeader title={title} index={index} total={total} />
        <div className="card">
          <Verdict ok={ok} correct={jg.correctCount + fg.correctCount} total={lineCount + fg.total} unit="項目" />
          <div className="section-title" style={{ marginTop: 12 }}>
            <span className={jg.allCorrect ? 'sym-ok' : 'sym-ng'}>{jg.allCorrect ? '✓' : '×'}</span> 決算整理仕訳
          </div>
          <JournalAnswer answer={q.lines} g={jg} />
          <div className="section-title" style={{ marginTop: 16 }}>
            <span className={fg.allCorrect ? 'sym-ok' : 'sym-ng'}>{fg.allCorrect ? '✓' : '×'}</span> P/L・B/Sの金額
          </div>
          <FieldResults g={fg} />
        </div>
        <ExplainCard why={q.why} calc={q.calc} topic={tpl.topic} whyTitle="なぜその処理になるか" calcTitle="金額の出し方" />
        {(message || (!ok && !reviewMode)) && <div className={`notice${ok ? '' : ' warn'}`}>{message}</div>}
        {problem}
        <div className="primary-bar">
          <button className="btn btn-ai" onClick={() => onDone(ok)}>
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
          <div className="section-title">1. 決算整理仕訳</div>
          <JournalInput rows={rows} setRows={setRows} frequent={frequent} />
          <div className="section-title">2. P/L・B/Sの金額</div>
          <div className="card">
            <FieldInputs fields={q.fields} inputs={inputs} setInput={setInput} showStage={false} />
          </div>
          <HintCard key={seed} hints={q.hints} />
        </div>
      </div>

      <div className="primary-bar">
        <button className="btn btn-ai" onClick={() => submit()}>
          答え合わせ
        </button>
      </div>

      {confirm === 'empty' && (
        <ConfirmModal
          title="まだ答えていないところがあります"
          body={`仕訳 ${userLines.length}行、金額 ${q.fields.length}項目中${filled}項目に回答済み。分からなくても、まず自分で考えてから答え合わせをすると記憶に残りやすくなります。`}
          okLabel="このまま採点"
          onOk={() => submit(true)}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === 'unbalanced' && (
        <ConfirmModal
          title="仕訳の貸借が一致していません"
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
