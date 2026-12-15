import { useEffect } from 'react'
import { ChevronIcon } from '../components/Icons'
import { KESSAN_TOPICS } from '../data/kessan'
import { CALC_TOPICS } from '../data/calc'
import { JOURNAL_TOPICS } from '../data/journal'
import { href } from '../lib/router'
import { topicRates } from '../lib/stats'
import { useAppData } from '../lib/storage'

export function DrillMenu({ missingTag, section }: { missingTag?: string; section?: string }) {
  const data = useAppData()
  const rates = new Map(topicRates(data).map((x) => [x.topic, x.r]))
  useEffect(() => {
    if (section) document.getElementById(`sec-${section}`)?.scrollIntoView({ block: 'start' })
  }, [section])
  const topicRow = (topic: string, count: number) => {
    const r = rates.get(topic)
    const pct = r?.rate == null ? null : Math.round(r.rate * 100)
    return (
      <a key={topic} className="list-row" href={href('/drill', { tag: topic })}>
        <span>{topic}</span>
        <span className="sub small">{count}パターン</span>
        <span className="spacer" />
        <span className={`num small${pct !== null && pct < 70 ? ' low-text' : ' sub'}`}>{pct === null ? '未学習' : `${pct}%`}</span>
        <ChevronIcon />
      </a>
    )
  }
  const consRate = rates.get('連結')
  return (
    <div className="stack">
      <h1 className="page-title">ドリル</h1>
      {missingTag && (
        <div className="notice warn">「{missingTag}」のドリルはまだありません。</div>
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
      <div className="card" id="sec-kessan">
        <h2>決算整理（第3問の部品）</h2>
        <div className="sub small">1問1整理。決算整理仕訳と、P/L・B/Sに載る金額の両方を答える。出題のたびに数字が変わる。</div>
        <a className="btn btn-block" style={{ margin: '8px 0' }} href={href('/drill/journal', { mode: 'kessan' })}>
          決算整理ミックス8問
        </a>
        {KESSAN_TOPICS.map((t) => topicRow(t.topic, t.count))}
      </div>
      <div className="card" id="sec-cons">
        <h2>連結ステップ（第2問）</h2>
        <div className="sub small">1つの設例を、タイムテーブル→開始仕訳→のれん償却→利益の振替→配当の修正→未実現利益の消去の順に進める。</div>
        <a className="list-row" href={href('/drill/cons')}>
          <span>6ステップで練習する</span>
          <span className="spacer" />
          <span className={`num small${consRate?.rate != null && consRate.rate < 0.7 ? ' low-text' : ' sub'}`}>
            {consRate?.rate == null ? '未学習' : `${Math.round(consRate.rate * 100)}%`}
          </span>
          <ChevronIcon />
        </a>
      </div>
    </div>
  )
}
