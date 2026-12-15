import { useMemo, useState } from 'react'
import { CalcFigure } from '../components/CalcFigure'
import {
  ExplainCard,
  FieldInputs,
  FieldResults,
  GivenTable,
  HintCard,
  JournalAnswer,
  JournalInput,
  Verdict,
  emptyRows,
  frequentAccounts,
  rowsToLines,
  useFieldInputs,
  type Row,
} from '../components/DrillParts'
import { CONS_COMMON, CONS_ID, CONS_STEP_NAMES, CONS_TOPIC, makeScenario, type ConsScenario, type ConsStep } from '../data/consolidation'
import { gradeCalc } from '../lib/calcGrading'
import { dateKey } from '../lib/dates'
import { grade, mergeLines } from '../lib/grading'
import { applyResult } from '../lib/review'
import { createRng, randomSeed } from '../lib/rng'
import { href } from '../lib/router'
import { updateData } from '../lib/storage'
import { DrillHeader, recordAttempt } from './JournalDrill'

interface Props {
  /** 復習などのキューの中で使うとき */
  embedded?: { title: string; index: number; total: number; seed: number; onDone: (correct: boolean) => void }
}

/** 上部の6つの丸：済み＝塗りつぶし、いま＝白抜き、未着手＝灰色 */
function StepDots({ current, results, sc }: { current: number; results: boolean[]; sc: ConsScenario }) {
  const currentCircle = current < sc.steps.length ? sc.steps[current].circle : CONS_STEP_NAMES.length
  return (
    <ol className="step-dots" aria-label="連結の6ステップ">
      {CONS_STEP_NAMES.map((name, i) => {
        const idx = sc.steps.map((s, k) => (s.circle === i ? k : -1)).filter((k) => k >= 0)
        const done = idx.every((k) => k < results.length)
        const ok = done && idx.every((k) => results[k])
        const state = done ? 'done' : i === currentCircle ? 'now' : 'todo'
        return (
          <li key={name} className={`step-dot ${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="dot" aria-hidden="true">
              {done ? (ok ? '✓' : '×') : i + 1}
            </span>
            <span className="dot-name">{name}</span>
            <span className="visually-hidden">{done ? (ok ? '（正解）' : '（不正解あり）') : state === 'now' ? '（いまのステップ）' : '（未着手）'}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function ConsolidationDrill({ embedded }: Props) {
  const [seed, setSeed] = useState(() => embedded?.seed ?? randomSeed())
  const sc = useMemo(() => makeScenario(createRng(seed)), [seed])
  const [step, setStep] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [finalMessage, setFinalMessage] = useState('')
  const title = embedded?.title ?? '連結ステップ'

  const restart = () => {
    setSeed(randomSeed())
    setStep(0)
    setResults([])
    setFinalMessage('')
    window.scrollTo(0, 0)
  }

  const onStepDone = (ok: boolean) => {
    const next = [...results, ok]
    setResults(next)
    if (next.length === sc.steps.length) {
      // 6ステップ全体で1問として復習リストを更新（全ステップ正解で正解）
      const allOk = next.every(Boolean)
      let msg = ''
      updateData((d) => {
        const upd = applyResult(d.review, CONS_ID, allOk, dateKey())
        msg = upd.message
        return { ...d, review: upd.map }
      })
      setFinalMessage(msg)
    }
    setStep((s) => s + 1)
    window.scrollTo(0, 0)
  }

  const header = embedded ? (
    <DrillHeader title={title} index={embedded.index} total={embedded.total} />
  ) : (
    <DrillHeader title={title} index={0} total={0} />
  )

  const scenarioCard = (
    <div className="card left">
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
        <span className="tag">{CONS_TOPIC}</span>
        <span className="sub small">第2問・6ステップの設例</span>
      </div>
      <div className="question-text">{sc.text}</div>
      <GivenTable rows={sc.table} />
    </div>
  )

  if (step >= sc.steps.length) {
    const ok = results.filter(Boolean).length
    const allOk = ok === results.length
    return (
      <div className="stack">
        {header}
        <StepDots current={step} results={results} sc={sc} />
        <div className="card">
          <h2>6ステップ完了</h2>
          <p className="num" style={{ fontSize: 24, fontWeight: 700, margin: '4px 0' }}>
            {results.length}問中 {ok}問 正解
          </p>
          <div className="stack" style={{ marginTop: 8, gap: 4 }}>
            {sc.steps.map((s, i) => (
              <div key={s.id} className="row">
                <span className={results[i] ? 'sym-ok' : 'sym-ng'}>{results[i] ? '✓' : '×'}</span>
                <span>{s.title}</span>
              </div>
            ))}
          </div>
          {finalMessage && <div className={`notice${allOk ? '' : ' warn'}`} style={{ marginTop: 12 }}>{finalMessage}</div>}
        </div>
        <div className="card">
          <h2>タイムテーブル（正解）</h2>
          <CalcFigure figure={sc.timetable} />
        </div>
        {embedded ? (
          <div className="primary-bar">
            <button className="btn btn-ai" onClick={() => embedded.onDone(allOk)}>
              {embedded.index + 1 >= embedded.total ? '結果を見る' : '次の問題'}
            </button>
          </div>
        ) : (
          <>
            <a className="btn btn-block" href={href('/')}>
              ホームへ戻る
            </a>
            <div className="primary-bar">
              <button className="btn btn-ai" onClick={restart}>
                新しい設例で練習する
              </button>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="stack">
      {header}
      <StepDots current={step} results={results} sc={sc} />
      <StepView key={`${seed}-${step}`} sc={sc} st={sc.steps[step]} seed={seed} isLast={step + 1 >= sc.steps.length} scenarioCard={scenarioCard} onDone={onStepDone} />
    </div>
  )
}

function StepView({ sc, st, seed, isLast, scenarioCard, onDone }: { sc: ConsScenario; st: ConsStep; seed: number; isLast: boolean; scenarioCard: React.ReactNode; onDone: (ok: boolean) => void }) {
  const [rows, setRows] = useState<Row[]>(() => emptyRows(st.lines && st.lines.length > 3 ? 3 : 2))
  const { inputs, setInput } = useFieldInputs()
  const frequent = useMemo(() => frequentAccounts(st.lines ?? [], st.confusables, seed, CONS_COMMON.slice(0, 7)), [st, seed])
  const [result, setResult] = useState<null | { ok: boolean; node: React.ReactNode }>(null)

  const submit = () => {
    let ok: boolean
    let node: React.ReactNode
    if (st.fields) {
      const g = gradeCalc(st.fields, inputs)
      ok = g.allCorrect
      node = (
        <>
          <Verdict ok={ok} correct={g.correctCount} total={g.total} unit="項目" />
          <div style={{ marginTop: 12 }}>
            <FieldResults g={g} />
          </div>
        </>
      )
      recordAttempt({ qid: st.id, topic: CONS_TOPIC, seed, correct: ok, review: false, extra: ok ? {} : { userAnswers: g.results.map((r) => ({ id: r.field.id, value: r.value, dir: r.dir })) } })
    } else {
      const userLines = rowsToLines(rows)
      const g = grade(st.lines!, userLines)
      ok = g.allCorrect
      node = (
        <>
          <Verdict ok={ok} correct={g.correctCount} total={mergeLines(st.lines!).length} unit="行" />
          <div className="section-title" style={{ marginTop: 12 }}>
            正解の仕訳
          </div>
          <JournalAnswer answer={st.lines!} g={g} />
        </>
      )
      recordAttempt({ qid: st.id, topic: CONS_TOPIC, seed, correct: ok, review: false, extra: ok ? {} : { userLines } })
    }
    setResult({ ok, node })
    window.scrollTo(0, 0)
  }

  const stepCard = (
    <div className="card left">
      <div className="sub small">ステップ {st.circle + 1}／6</div>
      <h2 style={{ marginTop: 2 }}>{st.title}</h2>
      <div className="question-text">{st.instruction}</div>
    </div>
  )

  const timetable = st.circle > 0 && (
    <details className="card" open>
      <summary className="section-title">ステップ1のタイムテーブル（参照用）</summary>
      <CalcFigure figure={sc.timetable} />
    </details>
  )

  if (result) {
    return (
      <>
        <div className="card">{result.node}</div>
        <ExplainCard why={st.why} calc={st.calc} topic={CONS_TOPIC} whyTitle="なぜその処理になるか" calcTitle="金額の出し方" />
        {stepCard}
        {timetable}
        <div className="primary-bar">
          <button className="btn btn-ai" onClick={() => onDone(result.ok)}>
            {isLast ? '結果を見る' : '次のステップへ'}
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="drill-layout">
        <div className="stack">
          {scenarioCard}
          {timetable}
        </div>
        <div className="stack">
          {stepCard}
          {st.fields ? (
            <div className="card">
              <FieldInputs fields={st.fields} inputs={inputs} setInput={setInput} />
            </div>
          ) : (
            <JournalInput rows={rows} setRows={setRows} frequent={frequent} />
          )}
          <HintCard hints={st.hints} />
        </div>
      </div>
      <div className="primary-bar">
        <button className="btn btn-ai" onClick={submit}>
          答え合わせ
        </button>
      </div>
    </>
  )
}
