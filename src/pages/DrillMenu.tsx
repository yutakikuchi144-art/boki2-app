import { ChevronIcon } from '../components/Icons'
import { CALC_PLANNED, CALC_TOPICS } from '../data/calc'
import { JOURNAL_TOPICS } from '../data/journal'
import { href } from '../lib/router'
import { topicRates } from '../lib/stats'
import { useAppData } from '../lib/storage'

export function DrillMenu({ missingTag }: { missingTag?: string }) {
  const data = useAppData()
  const rates = new Map(topicRates(data).map((x) => [x.topic, x.r]))
  return (
    <div className="stack">
      <h1 className="page-title">ドリル</h1>
      {missingTag && (
        <div className="notice warn">「{missingTag}」のドリルはまだありません（決算整理・連結などは今後の段階で追加します）。</div>
      )}
      <div className="card">
        <h2>工業簿記の計算（第5問）</h2>
        <div className="sub small">途中の数値から最終結果まで答える。1回5問、出題のたびに数字が変わる。</div>
        {CALC_TOPICS.map((t) => {
          const r = rates.get(t.topic)
          const pct = r?.rate == null ? null : Math.round(r.rate * 100)
          return (
            <a key={t.topic} className="list-row" href={href('/drill', { tag: t.topic })}>
              <span>{t.topic}</span>
              <span className="sub small">{t.count}パターン</span>
              <span className="spacer" />
              <span className={`num small${pct !== null && pct < 70 ? ' low-text' : ' sub'}`}>{pct === null ? '未学習' : `${pct}%`}</span>
              <ChevronIcon />
            </a>
          )
        })}
        <div className="sub small" style={{ marginTop: 8 }}>
          これから追加：{CALC_PLANNED.join('、')}
        </div>
      </div>
      <div className="card">
        <h2>仕訳ドリル（第1問・第4問）</h2>
        <div className="grid2" style={{ marginBottom: 8 }}>
          <a className="btn" href={href('/drill/journal', { mode: 'mix' })}>
            商業ミックス10問
          </a>
          <a className="btn" href={href('/drill/journal', { mode: 'kogyo' })}>
            工業仕訳ミックス10問
          </a>
        </div>
        {(['商業', '工業'] as const).map((g) => (
          <div key={g}>
            <div className="sub small" style={{ marginTop: 12 }}>
              {g === '商業' ? '商業簿記（第1問）' : '工業簿記（第4問）'}
            </div>
            {JOURNAL_TOPICS.filter((t) => t.group === g).map((t) => {
              const r = rates.get(t.topic)
              const pct = r?.rate == null ? null : Math.round(r.rate * 100)
              return (
                <a key={t.topic} className="list-row" href={href('/drill', { tag: t.topic })}>
                  <span>{t.topic}</span>
                  <span className="sub small">{t.count}パターン</span>
                  <span className="spacer" />
                  <span className={`num small${pct !== null && pct < 70 ? ' low-text' : ' sub'}`}>{pct === null ? '未学習' : `${pct}%`}</span>
                  <ChevronIcon />
                </a>
              )
            })}
          </div>
        ))}
      </div>
      <div className="card">
        <h2>これから追加するドリル</h2>
        <div className="sub">決算整理（第3問）と連結ステップ（第2問）は第3段階で追加します。</div>
      </div>
    </div>
  )
}
