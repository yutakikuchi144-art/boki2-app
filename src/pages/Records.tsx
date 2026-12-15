import { topicRates } from '../lib/stats'
import { useAppData } from '../lib/storage'

export function Records() {
  const data = useAppData()
  const rows = topicRates(data).sort((a, b) => {
    const ra = a.r.rate ?? 2
    const rb = b.r.rate ?? 2
    return ra - rb
  })
  const total = data.attempts.length
  const correct = data.attempts.filter((a) => a.correct).length
  return (
    <div className="stack">
      <h1 className="page-title">記録</h1>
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
        <div className="sub small">直近20回。70%未満は橙色。受験の目安などは第4段階で追加します。</div>
        {rows.map(({ topic, r }) => {
          const pct = r.rate === null ? null : Math.round(r.rate * 100)
          const low = pct !== null && pct < 70
          return (
            <div className="list-row" key={topic}>
              <span style={{ width: '7.5em', flex: 'none' }}>{topic}</span>
              <div className="meter" style={{ flex: 1, marginTop: 0 }}>
                <div className={`meter-fill${low ? ' low' : ''}`} style={{ width: `${pct ?? 0}%` }} />
              </div>
              <span className={`num small${low ? ' low-text' : ' sub'}`} style={{ width: '4.5em', textAlign: 'right' }}>
                {pct === null ? '未学習' : `${low ? '× ' : ''}${pct}%`}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
