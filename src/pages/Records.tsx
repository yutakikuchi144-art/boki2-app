import { useMemo, useState } from 'react'
import { CopyIcon, DownloadIcon } from '../components/Icons'
import { copyText, downloadText } from '../lib/clipboard'
import { dateKey } from '../lib/dates'
import { mistakesMarkdown, pickMistakes, type MistakeRange } from '../lib/mistakes'
import { READY_MIN_ATTEMPTS, readiness, topicRates } from '../lib/stats'
import { useAppData } from '../lib/storage'

const RANGES: { v: MistakeRange; label: string }[] = [
  { v: 7, label: '直近7日' },
  { v: 30, label: '直近30日' },
  { v: 'all', label: 'すべて' },
]

export function Records() {
  const data = useAppData()
  const rows = topicRates(data).sort((a, b) => (a.r.rate ?? 2) - (b.r.rate ?? 2))
  const total = data.attempts.length
  const correct = data.attempts.filter((a) => a.correct).length
  const ready = readiness(data)

  return (
    <div className="stack">
      <h1 className="page-title">記録</h1>

      <div className="card">
        <h2>受験の目安</h2>
        <div className="row" style={{ alignItems: 'baseline' }}>
          <span className="num" style={{ fontSize: 28, fontWeight: 700 }}>
            {ready.readyCount}
          </span>
          <span className="sub">/ 8 論点が正答率70%以上</span>
        </div>
        <div className="seg-bar" role="img" aria-label={`8論点中${ready.readyCount}論点が目標に到達`}>
          {ready.groups.map((g) => (
            <span key={g.name} className={g.ready ? 'on' : ''} />
          ))}
        </div>
        {ready.allReady ? (
          <div className="notice" style={{ marginTop: 12 }}>
            <b>✓ ネット試験の申し込みどき</b>　8論点すべてが正答率70%以上です。予想模試で通しの練習もしておきましょう。
          </div>
        ) : (
          <div className="sub small" style={{ marginTop: 8 }}>
            8論点すべてが70%以上になったら、ネット試験の申し込みどき。判定は各論点の直近30回（{READY_MIN_ATTEMPTS}回以上解いてから）。
          </div>
        )}
        <div style={{ marginTop: 8 }}>
          {ready.groups.map((g) => {
            const pct = g.r.rate === null ? null : Math.round(g.r.rate * 100)
            return (
              <div className="list-row" key={g.name}>
                <span className={g.ready ? 'sym-ok' : 'sym-ng'} aria-hidden="true">
                  {g.ready ? '✓' : '×'}
                </span>
                <span style={{ flex: 1 }}>
                  {g.name}
                  <span className="sub small">　{g.exam}</span>
                </span>
                <span className={`num small${g.ready ? ' sub' : ' low-text'}`} style={{ textAlign: 'right' }}>
                  {g.ready
                    ? `${pct}%`
                    : pct === null
                      ? '未学習'
                      : g.r.total < READY_MIN_ATTEMPTS
                        ? `${pct}%（あと${READY_MIN_ATTEMPTS - g.r.total}回）`
                        : `${pct}%`}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="card">
        <div className="row">
          <div>
            <div className="sub small">解いた問題</div>
            <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>
              {total}
            </div>
          </div>
          <span className="spacer" />
          <div>
            <div className="sub small">全体の正答率</div>
            <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>
              {total ? `${Math.round((correct / total) * 100)}%` : '—'}
            </div>
          </div>
          <span className="spacer" />
          <div>
            <div className="sub small">復習待ち</div>
            <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>
              {Object.keys(data.review).length}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>論点別の正答率（苦手な順）</h2>
        <div className="sub small">直近20回。70%未満は橙色と×で表示。</div>
        {rows.map(({ topic, r }) => {
          const pct = r.rate === null ? null : Math.round(r.rate * 100)
          const low = pct !== null && pct < 70
          return (
            <div className="list-row" key={topic}>
              <span style={{ width: '8.5em', flex: 'none' }}>{topic}</span>
              <div className="meter" style={{ flex: 1, marginTop: 0 }}>
                <div className={`meter-fill${low ? ' low' : ''}`} style={{ width: `${pct ?? 0}%` }} />
                <div className="meter-target" style={{ left: '70%' }} />
              </div>
              <span className={`num small${low ? ' low-text' : ' sub'}`} style={{ width: '4.5em', textAlign: 'right' }}>
                {pct === null ? '未学習' : `${low ? '× ' : ''}${pct}%`}
              </span>
            </div>
          )
        })}
      </div>

      <MistakeExport />
    </div>
  )
}

function MistakeExport() {
  const data = useAppData()
  const [range, setRange] = useState<MistakeRange>(7)
  const [msg, setMsg] = useState('')
  const count = useMemo(() => pickMistakes(data.attempts, range).length, [data.attempts, range])

  const build = () => mistakesMarkdown(data.attempts, range).markdown
  const copy = async () => setMsg((await copyText(build())) ? 'コピーしました。Obsidianのノートに貼り付けられます。' : 'コピーできませんでした。.mdで保存してください。')
  const save = () => {
    downloadText(build(), `簿記2級_間違えた問題_${dateKey()}.md`)
    setMsg('.mdファイルを保存しました。Obsidianの保管庫フォルダに入れると、そのままノートになります。')
  }

  return (
    <div className="card stack">
      <h2>間違えた問題の書き出し</h2>
      <div className="sub small">論点ごとの見出しで、問題文・自分の答え・正解・解説・日付をMarkdownにまとめます。</div>
      <div className="seg three" role="radiogroup" aria-label="書き出す期間">
        {RANGES.map((x) => (
          <button key={x.label} role="radio" aria-checked={range === x.v} className={range === x.v ? 'on' : ''} onClick={() => { setRange(x.v); setMsg('') }}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="sub small num">対象：{count}問</div>
      <div className="grid2">
        <button className="btn" onClick={copy} disabled={!count}>
          <CopyIcon />
          コピー
        </button>
        <button className="btn" onClick={save} disabled={!count}>
          <DownloadIcon />
          .mdで保存
        </button>
      </div>
      {msg && <div className="notice">{msg}</div>}
    </div>
  )
}
