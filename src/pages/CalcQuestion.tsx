import { useMemo, useState } from 'react'
import { CalcFigure } from '../components/CalcFigure'
import { LinkIcon, RefreshIcon } from '../components/Icons'
import type { CalcField, CalcTemplate } from '../data/calc/types'
import { gradeCalc, formatNumberInput, type CalcGrade, type CalcInput } from '../lib/calcGrading'
import { DIR_LABEL, type Dir } from '../lib/costing'
import { dateKey } from '../lib/dates'
import { obsidianUrl } from '../lib/obsidian'
import { applyResult } from '../lib/review'
import { createRng, randomSeed } from '../lib/rng'
import { href } from '../lib/router'
import { updateData, useAppData } from '../lib/storage'
import { DrillHeader } from './JournalDrill'

interface Props {
  title: string
  index: number
  total: number
  tpl: CalcTemplate
  seed: number
  reviewMode: boolean
  onDone: (correct: boolean) => void
}

const dirText = (f: CalcField, d: Dir) => (f.dirLabels ? f.dirLabels[d === 'fav' ? 0 : 1] : DIR_LABEL[d])

const fmt = (v: number, f: CalcField) =>
  `${v.toLocaleString('ja-JP', { minimumFractionDigits: f.decimals ?? 0, maximumFractionDigits: f.decimals ?? 0 })}${f.unit === '%' ? '%' : f.unit === '倍' ? '倍' : f.unit}`

export function CalcQuestion({ title, index, total, tpl, seed: initialSeed, reviewMode, onDone }: Props) {
  const [seed, setSeed] = useState(initialSeed)
  const q = useMemo(() => tpl.generate(createRng(seed)), [tpl, seed])
  const [inputs, setInputs] = useState<Record<string, CalcInput>>({})
  const [hints, setHints] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState<{ g: CalcGrade; message: string } | null>(null)

  const setInput = (id: string, patch: Partial<CalcInput>) =>
    setInputs((s) => ({ ...s, [id]: { ...(s[id] ?? { value: '' }), ...patch } }))

  const changeNumbers = () => {
    setSeed(randomSeed())
    setInputs({})
    setHints(0)
  }

  const filled = q.fields.filter((f) => (f.answer === undefined || inputs[f.id]?.value) && (!f.dir || inputs[f.id]?.dir)).length

  const submit = (force = false) => {
    if (!force && filled < q.fields.length) return setConfirm(true)
    setConfirm(false)
    const g = gradeCalc(q.fields, inputs)
    const today = dateKey()
    let message = ''
    updateData((d) => {
      const upd = applyResult(d.review, tpl.id, g.allCorrect, today)
      message = upd.message
      return {
        ...d,
        review: upd.map,
        attempts: [
          ...d.attempts,
          {
            qid: tpl.id,
            topic: tpl.topic,
            at: new Date().toISOString(),
            day: today,
            correct: g.allCorrect,
            seed,
            ...(g.allCorrect ? {} : { userAnswers: g.results.map((r) => ({ id: r.field.id, value: r.value, dir: r.dir })) }),
          },
        ],
      }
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
      <table className="given num">
        <tbody>
          {q.table.map(([k, v], i) => (
            <tr key={i}>
              <th>{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sub small" style={{ marginTop: 8 }}>
        端数処理：{q.rounding}
      </div>
    </div>
  )

  if (result) {
    return (
      <div className="stack">
        <DrillHeader title={title} index={index} total={total} />
        <CalcResult tpl={tpl} q={q} g={result.g} />
        {(result.message || (!result.g.allCorrect && !reviewMode)) && (
          <div className={`notice${result.g.allCorrect ? '' : ' warn'}`}>{result.message}</div>
        )}
        {problem}
        <div className="primary-bar">
          <button className="btn btn-ai" onClick={() => onDone(result.g.allCorrect)}>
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
            {q.fields.map((f, i) => (
              <div className="calc-field" key={f.id}>
                <label className="calc-label" htmlFor={`f-${f.id}`}>
                  <span className={`stage${f.final ? ' final' : ''}`}>{f.final ? '最終' : '途中'}</span>
                  {i + 1}. {f.label}
                </label>
                {f.answer !== undefined && (
                <div className="calc-input-row">
                  <input
                    id={`f-${f.id}`}
                    className="amount-input"
                    inputMode={f.decimals ? 'decimal' : 'numeric'}
                    autoComplete="off"
                    value={inputs[f.id]?.value ?? ''}
                    onChange={(e) => setInput(f.id, { value: formatNumberInput(e.target.value, f.decimals) })}
                  />
                  <span className="unit">{f.unit}</span>
                </div>
                )}
                {f.dir && (
                  <div className={`seg${f.answer === undefined ? ' wide' : ''}`} role="radiogroup" aria-label={f.dirLabels ? f.label : `${f.label}の有利・不利`}>
                    {(['fav', 'unfav'] as Dir[]).map((d) => (
                      <button
                        key={d}
                        role="radio"
                        aria-checked={inputs[f.id]?.dir === d}
                        className={inputs[f.id]?.dir === d ? 'on' : ''}
                        onClick={() => setInput(f.id, { dir: d })}
                      >
                        {dirText(f, d)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="card">
            {q.hints.slice(0, hints).map((h, k) => (
              <div className="hint" key={k} style={{ marginBottom: 8 }}>
                <b>ヒント {k + 1}</b>　{h}
              </div>
            ))}
            {hints < q.hints.length ? (
              <button className="btn" onClick={() => setHints((h) => h + 1)}>
                ヒントを見る（{hints + 1}/{q.hints.length}）
              </button>
            ) : (
              <span className="sub small">ヒントはここまで。答えを入力してから解説を確認しよう。</span>
            )}
          </div>
        </div>
      </div>

      <div className="primary-bar">
        <button className="btn btn-ai" onClick={() => submit()}>
          答え合わせ
        </button>
      </div>

      {confirm && (
        <div className="sheet-backdrop" style={{ alignItems: 'center' }} onClick={() => setConfirm(false)}>
          <div className="modal" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0, fontSize: 16 }}>まだ答えていない項目があります</h2>
            <p className="sub">
              {q.fields.length}項目中{filled}項目に回答済み（差異は有利・不利の選択も必要）。途中の数値まででも、自分で出してから答え合わせをすると記憶に残りやすくなります。
            </p>
            <div className="row">
              <button className="btn" onClick={() => submit(true)}>
                このまま採点
              </button>
              <span className="spacer" />
              <button className="btn btn-ai" onClick={() => setConfirm(false)}>
                入力に戻る
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CalcResult({ tpl, q, g }: { tpl: CalcTemplate; q: ReturnType<CalcTemplate['generate']>; g: CalcGrade }) {
  const data = useAppData()
  const ob = data.settings.obsidian
  return (
    <>
      <div className="card">
        {g.allCorrect ? (
          <div className="verdict ok">
            <span className="mark ok">✓</span>正解
          </div>
        ) : (
          <div className="verdict ng">
            <span className="mark ng">×</span>
            {g.correctCount > 0 ? '惜しい' : '不正解'}
            <span className="num" style={{ fontSize: 15, fontWeight: 500 }}>
              {g.total}項目中{g.correctCount}項目が正解
            </span>
          </div>
        )}
        <div className="stack" style={{ marginTop: 12 }}>
          {g.results.map((r) => (
            <div key={r.field.id} className={`ans-cell calc-ans${r.correct ? '' : ' ng'}`}>
              <div className="acct">
                <span className={r.correct ? 'sym-ok' : 'sym-ng'}>{r.correct ? '✓' : '×'}</span>
                {r.field.label}
              </div>
              <div className="amt">
                {r.field.answer !== undefined && fmt(r.field.answer, r.field)}
                {r.field.dir && <span className="dir-word">{dirText(r.field, r.field.dir)}</span>}
              </div>
              {!r.correct && (
                <div className="yours">
                  あなたの答え：
                  {r.field.answer === undefined ? null : r.value === null ? (
                    '（未回答）'
                  ) : (
                    <span className="num">{fmt(r.value, r.field)}</span>
                  )}
                  {r.field.dir && <>　{r.dir ? dirText(r.field, r.dir) : '（未選択）'}</>}
                  {r.dirOnlyWrong && '　← 金額は合っています'}
                </div>
              )}
            </div>
          ))}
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

      <div className="card">
        <h2>解説</h2>
        <div className="section-title" style={{ fontSize: 14 }}>
          なぜそう計算するか
        </div>
        <p style={{ marginTop: 0, color: 'var(--body)' }}>{q.why}</p>
        <div className="section-title" style={{ fontSize: 14 }}>
          計算の流れ
        </div>
        <ol className="calc num">
          {q.calc.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ol>
        <div style={{ marginTop: 12 }}>
          {ob.vault ? (
            <a className="btn" href={obsidianUrl(ob, tpl.topic)}>
              <LinkIcon />
              Obsidianでノートを開く：{tpl.topic}
            </a>
          ) : (
            <a className="btn" href={href('/settings')}>
              <LinkIcon />
              Obsidianでノートを開く：{tpl.topic}（設定で保管庫名を入力）
            </a>
          )}
        </div>
      </div>
    </>
  )
}
