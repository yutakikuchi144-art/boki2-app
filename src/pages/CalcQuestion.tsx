import { useMemo, useState } from 'react'
import { CalcFigure } from '../components/CalcFigure'
import {
  ConfirmModal,
  ExplainCard,
  FieldInputs,
  FieldResults,
  GivenTable,
  HintCard,
  Verdict,
  filledCount,
  useFieldInputs,
} from '../components/DrillParts'
import { RefreshIcon } from '../components/Icons'
import type { CalcTemplate } from '../data/calc/types'
import { gradeCalc, type CalcGrade } from '../lib/calcGrading'
import { createRng, randomSeed } from '../lib/rng'
import { DrillHeader, recordAttempt } from './JournalDrill'

interface Props {
  title: string
  index: number
  total: number
  tpl: CalcTemplate
  seed: number
  reviewMode: boolean
  onDone: (correct: boolean) => void
}

export function CalcQuestion({ title, index, total, tpl, seed: initialSeed, reviewMode, onDone }: Props) {
  const [seed, setSeed] = useState(initialSeed)
  const q = useMemo(() => tpl.generate(createRng(seed)), [tpl, seed])
  const { inputs, setInput, reset } = useFieldInputs()
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState<{ g: CalcGrade; message: string } | null>(null)

  const changeNumbers = () => {
    setSeed(randomSeed())
    reset()
  }

  const filled = filledCount(q.fields, inputs)

  const submit = (force = false) => {
    if (!force && filled < q.fields.length) return setConfirm(true)
    setConfirm(false)
    const g = gradeCalc(q.fields, inputs)
    const message = recordAttempt({
      qid: tpl.id,
      topic: tpl.topic,
      seed,
      correct: g.allCorrect,
      extra: g.allCorrect ? {} : { userAnswers: g.results.map((r) => ({ id: r.field.id, value: r.value, dir: r.dir })) },
    })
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
      <div className="sub small" style={{ marginTop: 8 }}>
        端数処理：{q.rounding}
      </div>
    </div>
  )

  if (result) {
    const { g, message } = result
    return (
      <div className="stack">
        <DrillHeader title={title} index={index} total={total} />
        <div className="card">
          <Verdict ok={g.allCorrect} correct={g.correctCount} total={g.total} unit="項目" />
          <div style={{ marginTop: 12 }}>
            <FieldResults g={g} />
          </div>
        </div>
        <div className="card">
          <h2>図と公式</h2>
          <CalcFigure figure={q.figure} />
          <ul className="formulas">
            {q.formulas.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
        <ExplainCard why={q.why} calc={q.calc} topic={tpl.topic} whyTitle="なぜそう計算するか" calcTitle="計算の流れ" />
        {(message || (!g.allCorrect && !reviewMode)) && <div className={`notice${g.allCorrect ? '' : ' warn'}`}>{message}</div>}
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
          <div className="card">
            <FieldInputs fields={q.fields} inputs={inputs} setInput={setInput} />
          </div>
          <HintCard key={seed} hints={q.hints} />
        </div>
      </div>

      <div className="primary-bar">
        <button className="btn btn-ai" onClick={() => submit()}>
          答え合わせ
        </button>
      </div>

      {confirm && (
        <ConfirmModal
          title="まだ答えていない項目があります"
          body={`${q.fields.length}項目中${filled}項目に回答済み（差異や二択は選択も必要）。途中の数値まででも、自分で出してから答え合わせをすると記憶に残りやすくなります。`}
          okLabel="このまま採点"
          onOk={() => submit(true)}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  )
}
