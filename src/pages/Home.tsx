import { CalcIcon, ChartIcon, ChevronIcon, ClockIcon, JournalIcon, ListIcon, TimerIcon } from '../components/Icons'
import { DownloadIcon } from '../components/Icons'
import { downloadBackup } from '../lib/clipboard'
import { dateKey, formatJapaneseDate } from '../lib/dates'
import { href } from '../lib/router'
import { CATEGORIES, TARGET_RATE, categoryRates, reviewBreakdown, streak } from '../lib/stats'
import { backupDue, useAppData } from '../lib/storage'

export function Home() {
  const data = useAppData()
  const days = streak(data)
  const rb = reviewBreakdown(data)
  const rates = categoryRates(data)
  const minutes = Math.max(1, Math.ceil(rb.total * 1.5))
  const backupDays = backupDue(data, dateKey())

  return (
    <div className="stack">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div>
          <div className="sub">{formatJapaneseDate()}</div>
          <h1 className="page-title" style={{ marginTop: 0 }}>
            今日の学習
          </h1>
        </div>
        <span className="spacer" />
        <div style={{ textAlign: 'right' }}>
          <div className="sub small">連続学習</div>
          <div className="num" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>
            {days}
            <span style={{ fontSize: 13, fontWeight: 500 }}> 日</span>
          </div>
        </div>
      </div>

      {backupDays !== null && (
        <div className="notice warn backup-notice" role="status">
          <div>
            <b>記録のバックアップをおすすめします</b>
            <div className="small">
              {data.settings.lastBackup ? `最後に書き出してから${backupDays}日たちました。` : `記録をまだ一度も書き出していません（学習開始から${backupDays}日）。`}
              ブラウザのデータが消えると記録も消えるので、ファイルに書き出しておきましょう。
            </div>
          </div>
          <button className="btn" onClick={downloadBackup}>
            <DownloadIcon />
            記録を書き出す
          </button>
        </div>
      )}

      <div className="card review-card">
        <div className="row">
          <div>
            <div className="sub">今日の復習</div>
            <div className="big num">
              {rb.total}
              <span style={{ fontSize: 16, fontWeight: 500 }}> 問</span>
            </div>
          </div>
          <span className="spacer" />
          {rb.total > 0 && (
            <div className="row sub small">
              <ClockIcon />約{minutes}分
            </div>
          )}
        </div>
        <div className="chips" style={{ margin: '8px 0 12px' }}>
          <span className="chip">仕訳 {rb.journal}</span>
          <span className="chip">工業 {rb.kogyo}</span>
          <span className="chip">決算 {rb.kessan}</span>
          {rb.cons > 0 && <span className="chip">連結 {rb.cons}</span>}
        </div>
        {rb.total > 0 ? (
          <a className="btn btn-block" href={href('/drill/journal', { mode: 'review' })}>
            復習をはじめる
          </a>
        ) : (
          <div className="sub small">今日の復習はありません。新しい論点を解いてみましょう。</div>
        )}
      </div>

      <a className="btn btn-block" style={{ minHeight: 52, fontSize: 16 }} href={href('/drill/journal', { mode: 'quick' })}>
        <ClockIcon />
        5分モード（苦手論点から5問）
      </a>

      <div className="card">
        <h2>仕上がり度</h2>
        <div className="sub small" style={{ marginBottom: 8 }}>
          直近の正答率。縦線は目標の{TARGET_RATE * 100}%
        </div>
        {CATEGORIES.map((c) => {
          const r = rates[c]
          const pct = r.rate === null ? null : Math.round(r.rate * 100)
          const low = pct !== null && pct < TARGET_RATE * 100
          return (
            <div className="meter-row" key={c}>
              <div className="meter-label">
                <span>{c}</span>
                <span className={`num${low ? ' low-text' : ''}`}>
                  {pct === null ? <span className="sub">未学習</span> : `${pct}%`}
                  {low && <span className="small">（目標未満）</span>}
                </span>
              </div>
              <div className="meter" role="img" aria-label={`${c} 正答率 ${pct ?? 0}%`}>
                <div className={`meter-fill${low ? ' low' : ''}`} style={{ width: `${pct ?? 0}%` }} />
                <div className="meter-target" style={{ left: `${TARGET_RATE * 100}%` }} />
              </div>
            </div>
          )
        })}
      </div>

      <div className="section-title" style={{ marginTop: 20 }}>
        ドリル
      </div>
      <div className="grid2">
        <a className="card entry" href={href('/drill/journal')}>
          <JournalIcon />
          <div className="entry-title">仕訳ドリル</div>
          <div className="sub small">第1問・第4問</div>
        </a>
        <a className="card entry" href={href('/drill')}>
          <CalcIcon />
          <div className="entry-title">工業簿記の計算</div>
          <div className="sub small">第5問（6種類の計算）</div>
        </a>
        <a className="card entry" href={href('/drill', { section: 'kessan' })}>
          <ListIcon />
          <div className="entry-title">決算整理</div>
          <div className="sub small">第3問の部品（仕訳＋P/L・B/S）</div>
        </a>
        <a className="card entry" href={href('/drill/cons')}>
          <ChartIcon />
          <div className="entry-title">連結ステップ</div>
          <div className="sub small">第2問（6ステップ）</div>
        </a>
      </div>

      <a className="card list-row timer-entry" href={href('/timer')}>
        <TimerIcon />
        <span style={{ flex: 1 }}>
          <b>模試タイマー</b>
          <div className="sub small">予想模試を解くときの90分の時間配分（第1〜5問の目安）</div>
        </span>
        <ChevronIcon />
      </a>
    </div>
  )
}
