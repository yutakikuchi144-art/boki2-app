// 仕訳ドリル・計算ドリル・決算整理・連結で共通に使う入力欄と採点表示
import { useState } from 'react'
import type { CalcField } from '../data/calc/types'
import { formatNumberInput, type CalcGrade, type CalcInput } from '../lib/calcGrading'
import { DIR_LABEL, type Dir } from '../lib/costing'
import { formatAmountInput, parseAmount, yen } from '../lib/format'
import { mergeLines, totals, type AnswerLine, type GradeResult } from '../lib/grading'
import { obsidianUrl } from '../lib/obsidian'
import { createRng } from '../lib/rng'
import { href } from '../lib/router'
import { useAppData, type UserLine } from '../lib/storage'
import { AccountPicker } from './AccountPicker'
import { LinkIcon, PlusIcon } from './Icons'

// ---------- 仕訳の入力 ----------

export interface Cell {
  account: string
  amount: string
}
export interface Row {
  debit: Cell
  credit: Cell
}
export const emptyRow = (): Row => ({ debit: { account: '', amount: '' }, credit: { account: '', amount: '' } })
export const emptyRows = (n = 2) => Array.from({ length: n }, emptyRow)

export function rowsToLines(rows: Row[]): UserLine[] {
  return rows.flatMap((r) =>
    (['debit', 'credit'] as const).flatMap((side) => {
      const amt = parseAmount(r[side].amount)
      return r[side].account && amt ? [{ side, account: r[side].account, amount: amt }] : []
    }),
  )
}

const COMMON = ['現金', '当座預金', '普通預金', '売掛金', '買掛金', '未収入金', '未払金']

/** 「よく使う」タブの科目：正解の科目 ＋ 紛らわしい科目 ＋ よく使う科目を混ぜて12個前後 */
export function frequentAccounts(lines: readonly AnswerLine[], confusables: readonly string[] = [], seed = 1, common = COMMON): string[] {
  const r = createRng(seed + 1)
  const base = new Set([...lines.map((l) => l.account), ...confusables])
  for (const a of r.shuffle(common)) {
    if (base.size >= 12) break
    base.add(a)
  }
  return r.shuffle([...base])
}

export function JournalInput({ rows, setRows, frequent }: { rows: Row[]; setRows: (f: (rs: Row[]) => Row[]) => void; frequent: string[] }) {
  const [picker, setPicker] = useState<{ row: number; side: 'debit' | 'credit' } | null>(null)
  const sum = totals(rowsToLines(rows))
  const setCell = (i: number, side: 'debit' | 'credit', patch: Partial<Cell>) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, [side]: { ...r[side], ...patch } } : r)))
  return (
    <div className="card">
      <div className="jtable" style={{ marginBottom: 8 }}>
        <div className="jhead">借方</div>
        <div className="jhead">貸方</div>
      </div>
      <div className="stack">
        {rows.map((r, i) => (
          <div className="jtable" key={i}>
            {(['debit', 'credit'] as const).map((side) => (
              <div className="jcell" key={side}>
                <button
                  className={`acct-btn${r[side].account ? (r[side].account.length >= 12 ? ' long' : '') : ' empty'}`}
                  onClick={() => setPicker({ row: i, side })}
                  aria-label={`${side === 'debit' ? '借方' : '貸方'}${i + 1}行目の勘定科目`}
                >
                  {r[side].account || '科目を選ぶ'}
                </button>
                <input
                  className="amount-input"
                  inputMode="numeric"
                  placeholder="金額"
                  aria-label={`${side === 'debit' ? '借方' : '貸方'}${i + 1}行目の金額`}
                  value={r[side].amount}
                  onChange={(e) => setCell(i, side, { amount: formatAmountInput(e.target.value) })}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
          <PlusIcon />
          行を追加
        </button>
        <span className="spacer" />
      </div>
      <div className="totals num" style={{ marginTop: 8 }}>
        <div>借方合計 {yen(sum.debit)}</div>
        <div>貸方合計 {yen(sum.credit)}</div>
      </div>
      {picker && (
        <AccountPicker
          frequent={frequent}
          current={rows[picker.row][picker.side].account}
          onClose={() => setPicker(null)}
          onSelect={(a) => {
            setCell(picker.row, picker.side, { account: a })
            setPicker(null)
          }}
        />
      )}
    </div>
  )
}

/** 正解の仕訳。間違えた行は橙色にして「あなたの答え」を添える */
export function JournalAnswer({ answer, g }: { answer: readonly AnswerLine[]; g: GradeResult }) {
  const ans = mergeLines(answer)
  const debits = g.lines.filter((l) => l.line.side === 'debit')
  const credits = g.lines.filter((l) => l.line.side === 'credit')
  const n = Math.max(debits.length, credits.length, ans.length ? 1 : 0)
  return (
    <>
      <div className="jtable" style={{ marginBottom: 6 }}>
        <div className="jhead">借方</div>
        <div className="jhead">貸方</div>
      </div>
      <div className="stack" style={{ marginTop: 0 }}>
        {Array.from({ length: n }, (_, i) => (
          <div className="jtable" key={i}>
            {[debits[i], credits[i]].map((l, k) =>
              l ? (
                <div className={`ans-cell${l.correct ? '' : ' ng'}`} key={k}>
                  <div className="acct">
                    <span className={l.correct ? 'sym-ok' : 'sym-ng'}>{l.correct ? '✓' : '×'}</span>
                    {l.line.account}
                  </div>
                  <div className="amt">{yen(l.line.amount)}</div>
                  {!l.correct && (
                    <div className="yours">
                      あなたの答え：{l.yours ? <span className="num">{yen(l.yours.amount)}</span> : '（この行なし）'}
                    </div>
                  )}
                </div>
              ) : (
                <div key={k} />
              ),
            )}
          </div>
        ))}
      </div>
      {g.extras.length > 0 && (
        <div className="notice warn" style={{ marginTop: 10 }}>
          <b>× 正解にない行（あなたの答え）</b>
          {g.extras.map((e, i) => (
            <div key={i} className="num">
              {e.side === 'debit' ? '借方' : '貸方'}　{e.account}　{yen(e.amount)}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ---------- 数値（と二択）の入力 ----------

export const dirText = (f: CalcField, d: Dir) => (f.dirLabels ? f.dirLabels[d === 'fav' ? 0 : 1] : DIR_LABEL[d])

export const fmtField = (v: number, f: CalcField) =>
  `${v.toLocaleString('ja-JP', { minimumFractionDigits: f.decimals ?? 0, maximumFractionDigits: f.decimals ?? 0 })}${f.unit}`

export type Inputs = Record<string, CalcInput>

export function useFieldInputs() {
  const [inputs, setInputs] = useState<Inputs>({})
  const setInput = (id: string, patch: Partial<CalcInput>) =>
    setInputs((s) => ({ ...s, [id]: { ...(s[id] ?? { value: '' }), ...patch } }))
  return { inputs, setInput, reset: () => setInputs({}) }
}

export const filledCount = (fields: CalcField[], inputs: Inputs) =>
  fields.filter((f) => (f.answer === undefined || inputs[f.id]?.value) && (!f.dir || inputs[f.id]?.dir)).length

export function FieldInputs({
  fields,
  inputs,
  setInput,
  showStage = true,
}: {
  fields: CalcField[]
  inputs: Inputs
  setInput: (id: string, patch: Partial<CalcInput>) => void
  showStage?: boolean
}) {
  return (
    <>
      {fields.map((f, i) => (
        <div className="calc-field" key={f.id}>
          <label className="calc-label" htmlFor={`f-${f.id}`}>
            {showStage && <span className={`stage${f.final ? ' final' : ''}`}>{f.final ? '最終' : '途中'}</span>}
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
    </>
  )
}

export function FieldResults({ g }: { g: CalcGrade }) {
  return (
    <div className="stack" style={{ marginTop: 0 }}>
      {g.results.map((r) => (
        <div key={r.field.id} className={`ans-cell calc-ans${r.correct ? '' : ' ng'}`}>
          <div className="acct">
            <span className={r.correct ? 'sym-ok' : 'sym-ng'}>{r.correct ? '✓' : '×'}</span>
            {r.field.label}
          </div>
          <div className="amt">
            {r.field.answer !== undefined && fmtField(r.field.answer, r.field)}
            {r.field.dir && <span className="dir-word">{dirText(r.field, r.field.dir)}</span>}
          </div>
          {!r.correct && (
            <div className="yours">
              あなたの答え：
              {r.field.answer === undefined ? null : r.value === null ? '（未回答）' : <span className="num">{fmtField(r.value, r.field)}</span>}
              {r.field.dir && <>　{r.dir ? dirText(r.field, r.dir) : '（未選択）'}</>}
              {r.dirOnlyWrong && '　← 金額は合っています'}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------- 判定・ヒント・解説 ----------

export function Verdict({ ok, correct, total, unit }: { ok: boolean; correct: number; total: number; unit: string }) {
  return ok ? (
    <div className="verdict ok">
      <span className="mark ok">✓</span>正解
    </div>
  ) : (
    <div className="verdict ng">
      <span className="mark ng">×</span>
      {correct > 0 ? '惜しい' : '不正解'}
      <span className="num" style={{ fontSize: 15, fontWeight: 500 }}>
        {total}
        {unit}中{correct}
        {unit}が正解
      </span>
    </div>
  )
}

export function HintCard({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(0)
  return (
    <div className="card">
      {hints.slice(0, shown).map((h, k) => (
        <div className="hint" key={k} style={{ marginBottom: 8 }}>
          <b>ヒント {k + 1}</b>　{h}
        </div>
      ))}
      {shown < hints.length ? (
        <button className="btn" onClick={() => setShown((h) => h + 1)}>
          ヒントを見る（{shown + 1}/{hints.length}）
        </button>
      ) : (
        <span className="sub small">ヒントはここまで。答えを入力してから解説を確認しよう。</span>
      )}
    </div>
  )
}

export function ObsidianLink({ topic }: { topic: string }) {
  const ob = useAppData().settings.obsidian
  return ob.vault ? (
    <a className="btn" href={obsidianUrl(ob, topic)}>
      <LinkIcon />
      Obsidianでノートを開く：{topic}
    </a>
  ) : (
    <a className="btn" href={href('/settings')}>
      <LinkIcon />
      Obsidianでノートを開く：{topic}（設定で保管庫名を入力）
    </a>
  )
}

export function ExplainCard({ why, calc, topic, whyTitle = 'なぜその処理になるか', calcTitle = '金額の出し方' }: {
  why: string
  calc: string[]
  topic: string
  whyTitle?: string
  calcTitle?: string
}) {
  return (
    <div className="card">
      <h2>解説</h2>
      <div className="section-title" style={{ fontSize: 14 }}>
        {whyTitle}
      </div>
      <p style={{ marginTop: 0, color: 'var(--body)' }}>{why}</p>
      <div className="section-title" style={{ fontSize: 14 }}>
        {calcTitle}
      </div>
      <ol className="calc num">
        {calc.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ol>
      <div style={{ marginTop: 12 }}>
        <ObsidianLink topic={topic} />
      </div>
    </div>
  )
}

/** 答え合わせ前の確認ダイアログ */
export function ConfirmModal({ title, body, okLabel, onOk, onCancel }: { title: string; body: React.ReactNode; okLabel: string; onOk: () => void; onCancel: () => void }) {
  return (
    <div className="sheet-backdrop" style={{ alignItems: 'center' }} onClick={onCancel}>
      <div className="modal" role="alertdialog" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ marginTop: 0, fontSize: 16 }}>{title}</h2>
        <div className="sub" style={{ marginBottom: 12 }}>
          {body}
        </div>
        <div className="row">
          <button className="btn" onClick={onOk}>
            {okLabel}
          </button>
          <span className="spacer" />
          <button className="btn btn-ai" onClick={onCancel}>
            入力に戻る
          </button>
        </div>
      </div>
    </div>
  )
}

/** 問題の資料（左：項目、右：値） */
export function GivenTable({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return null
  return (
    <table className="given num">
      <tbody>
        {rows.map(([k, v], i) => (
          <tr key={i}>
            <th>{k}</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
