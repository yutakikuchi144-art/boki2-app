import { useMemo, useState } from 'react'
import { AccountPicker } from '../components/AccountPicker'
import { BackIcon, LinkIcon, PlusIcon } from '../components/Icons'
import { CALC_BY_ID } from '../data/calc'
import { TEMPLATE_BY_ID } from '../data/journal'
import { CalcQuestion } from './CalcQuestion'
import type { Generated, JournalTemplate } from '../data/journal/types'
import { dateKey } from '../lib/dates'
import { formatAmountInput, parseAmount, yen } from '../lib/format'
import { grade, mergeLines, totals, type GradeResult } from '../lib/grading'
import { obsidianUrl } from '../lib/obsidian'
import { applyResult } from '../lib/review'
import { createRng, randomSeed } from '../lib/rng'
import { href, navigate } from '../lib/router'
import { mixQueue, quickQueue, reviewQueue, topicQueue, type QueueItem } from '../lib/stats'
import { getData, updateData, useAppData, type UserLine } from '../lib/storage'

export type DrillMode = 'topic' | 'review' | 'quick' | 'mix' | 'kogyo'

const MODE_LABEL: Record<DrillMode, string> = {
  topic: '論点別',
  review: '今日の復習',
  quick: '5分モード',
  mix: 'ミックス（商業）',
  kogyo: 'ミックス（工業仕訳）',
}

const COMMON = ['現金', '当座預金', '普通預金', '売掛金', '買掛金', '未収入金', '未払金']

interface Cell {
  account: string
  amount: string
}
interface Row {
  debit: Cell
  credit: Cell
}
const emptyRow = (): Row => ({ debit: { account: '', amount: '' }, credit: { account: '', amount: '' } })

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
  const frequent = useMemo(() => {
    const r = createRng(seed + 1)
    const base = new Set([...q.lines.map((l) => l.account), ...(q.confusables ?? [])])
    for (const a of r.shuffle(COMMON)) {
      if (base.size >= 12) break
      base.add(a)
    }
    return r.shuffle([...base])
  }, [q, seed])

  const [rows, setRows] = useState<Row[]>([emptyRow(), emptyRow()])
  const [hints, setHints] = useState(0)
  const [picker, setPicker] = useState<{ row: number; side: 'debit' | 'credit' } | null>(null)
  const [confirm, setConfirm] = useState<null | 'unbalanced' | 'empty'>(null)
  const [result, setResult] = useState<{ g: GradeResult; message: string; userLines: UserLine[] } | null>(null)

  const userLines: UserLine[] = rows.flatMap((r) =>
    (['debit', 'credit'] as const).flatMap((side) => {
      const amt = parseAmount(r[side].amount)
      return r[side].account && amt ? [{ side, account: r[side].account, amount: amt }] : []
    }),
  )
  const sum = totals(userLines)

  const setCell = (i: number, side: 'debit' | 'credit', patch: Partial<Cell>) =>
    setRows((rs) => rs.map((r, k) => (k === i ? { ...r, [side]: { ...r[side], ...patch } } : r)))

  const submit = (force = false) => {
    if (!force) {
      if (userLines.length === 0) return setConfirm('empty')
      if (sum.debit !== sum.credit) return setConfirm('unbalanced')
    }
    setConfirm(null)
    const g = grade(q.lines, userLines)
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
            ...(g.allCorrect ? {} : { userLines }),
          },
        ],
      }
    })
    setResult({ g, message, userLines })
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
    return (
      <div className="stack">
        <DrillHeader title={title} index={index} total={total} />
        <Result q={q} tpl={tpl} g={result.g} message={result.message} mode={mode} />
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
                        className={`acct-btn${r[side].account ? '' : ' empty'}`}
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

      {confirm && (
        <div className="sheet-backdrop" style={{ alignItems: 'center' }} onClick={() => setConfirm(null)}>
          <div className="modal" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            {confirm === 'empty' ? (
              <>
                <h2 style={{ marginTop: 0, fontSize: 16 }}>まだ何も入力されていません</h2>
                <p className="sub">分からなくても、まず自分で考えた仕訳を書いてから答え合わせをすると記憶に残りやすくなります。</p>
                <div className="row">
                  <button className="btn" onClick={() => submit(true)}>
                    このまま答えを見る
                  </button>
                  <span className="spacer" />
                  <button className="btn btn-ai" onClick={() => setConfirm(null)}>
                    入力に戻る
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 style={{ marginTop: 0, fontSize: 16 }}>貸借が一致していません</h2>
                <p className="num">
                  借方 {yen(sum.debit)} ／ 貸方 {yen(sum.credit)}（差額 {yen(Math.abs(sum.debit - sum.credit))}）
                </p>
                <div className="row">
                  <button className="btn" onClick={() => submit(true)}>
                    このまま採点
                  </button>
                  <span className="spacer" />
                  <button className="btn btn-ai" onClick={() => setConfirm(null)}>
                    見直す
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Result({ q, tpl, g, message, mode }: { q: Generated; tpl: JournalTemplate; g: GradeResult; message: string; mode: DrillMode }) {
  const data = useAppData()
  const ans = mergeLines(q.lines)
  const debits = g.lines.filter((l) => l.line.side === 'debit')
  const credits = g.lines.filter((l) => l.line.side === 'credit')
  const n = Math.max(debits.length, credits.length)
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
              {ans.length}行中{g.correctCount}行が正解
            </span>
          </div>
        )}
        <div className="section-title" style={{ marginTop: 12 }}>
          正解の仕訳
        </div>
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
      </div>

      <div className="card">
        <h2>解説</h2>
        <div className="section-title" style={{ fontSize: 14 }}>
          なぜその科目か
        </div>
        <p style={{ marginTop: 0, color: 'var(--body)' }}>{q.why}</p>
        <div className="section-title" style={{ fontSize: 14 }}>
          金額の出し方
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

      {(message || (!g.allCorrect && mode !== 'review')) && (
        <div className={`notice${g.allCorrect ? '' : ' warn'}`}>{message}</div>
      )}
    </>
  )
}
