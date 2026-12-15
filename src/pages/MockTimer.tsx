import { useEffect, useRef, useState } from 'react'
import { ConfirmModal } from '../components/DrillParts'
import { BackIcon } from '../components/Icons'
import { navigate } from '../lib/router'
import { loadTimer, saveTimer, updateData, useAppData } from '../lib/storage'
import {
  EXAM_MINUTES,
  INITIAL_TIMER,
  SEG_LABEL,
  SEG_NOTE,
  checkpoints,
  elapsedMs,
  fmtClock,
  isStarted,
  nextSeg,
  pause,
  planTotal,
  segOrder,
  start,
  type SegId,
  type TimerPlan,
  type TimerState,
} from '../lib/timer'

const MIN = 60_000

/** 動いている間は画面を消さない（対応ブラウザのみ） */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const req = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (alive) lock = l
          else l.release()
        })
        .catch(() => {})
    req()
    const onVis = () => document.visibilityState === 'visible' && req()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [on])
}

export function MockTimer() {
  const plan = useAppData().settings.timerPlan
  const [s, setS] = useState<TimerState>(loadTimer)
  const [now, setNow] = useState(() => Date.now())
  const [confirmReset, setConfirmReset] = useState(false)
  const running = s.runningSince !== null
  const order = segOrder(plan)
  const done = s.segIndex >= order.length

  const apply = (f: (t: TimerState, at: number) => TimerState) => {
    const at = Date.now()
    setS((cur) => {
      const n = f(cur, at)
      saveTimer(n)
      return n
    })
    setNow(at)
  }

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [running])
  useWakeLock(running)

  const elapsed = elapsedMs(s, now)
  const seg = done ? null : order[s.segIndex]
  const segElapsed = elapsed - s.segStart
  const segTarget = seg === null ? 0 : plan.minutes[seg] * MIN
  const segOver = seg !== null && segElapsed > segTarget

  // 目安を超えた瞬間に一度だけ振動で知らせる
  const buzzed = useRef('')
  useEffect(() => {
    const key = `${s.segIndex}`
    if (running && segOver && buzzed.current !== key) {
      buzzed.current = key
      navigator.vibrate?.([200, 100, 200])
    }
  }, [running, segOver, s.segIndex])

  const remaining = EXAM_MINUTES * MIN - elapsed
  const started = isStarted(s)

  return (
    <div className="stack">
      <div className="row">
        <button className="btn btn-ghost" style={{ paddingLeft: 0 }} onClick={() => (history.length > 1 ? history.back() : navigate('/'))}>
          <BackIcon />
          戻る
        </button>
        <span className="spacer" />
        <b>模試タイマー（90分）</b>
        <span className="spacer" />
        <span style={{ width: 64 }} />
      </div>

      <div className={`card timer-main${remaining < 0 ? ' over' : ''}`}>
        <div className="sub small">{remaining < 0 ? '試験時間を超過' : '残り時間'}</div>
        <div className="timer-big num" aria-live="off">
          {fmtClock(remaining)}
        </div>
        <div className="progress" style={{ marginTop: 8 }}>
          <div style={{ width: `${Math.min(100, (elapsed / (EXAM_MINUTES * MIN)) * 100)}%` }} />
        </div>
        <div className="sub small num" style={{ marginTop: 6 }}>
          経過 {fmtClock(elapsed)}　{running ? '計測中' : started ? (done ? '終了' : '一時停止中') : '未開始'}
        </div>
      </div>

      {seg !== null && started && (
        <div className={`card seg-now${segOver ? ' over' : ''}`}>
          <div className="row">
            <b style={{ fontSize: 18 }}>{SEG_LABEL[seg]}</b>
            <span className="sub small">{SEG_NOTE[seg]}</span>
          </div>
          <div className="row" style={{ marginTop: 6, alignItems: 'baseline' }}>
            <span className="num" style={{ fontSize: 28, fontWeight: 700 }}>
              {fmtClock(segElapsed)}
            </span>
            <span className="sub" style={{ whiteSpace: 'nowrap' }}>／ 目安 {plan.minutes[seg]}分</span>
            <span className="spacer" />
            {segOver ? (
              <span className="low-text small">× 目安を{fmtClock(segTarget - segElapsed).slice(1)}超過。次へ進もう</span>
            ) : (
              <span className="sub small num">あと {fmtClock(segTarget - segElapsed)}</span>
            )}
          </div>
          <div className="meter" style={{ marginTop: 8 }}>
            <div className={`meter-fill${segOver ? ' low' : ''}`} style={{ width: `${Math.min(100, (segElapsed / Math.max(segTarget, 1)) * 100)}%` }} />
          </div>
        </div>
      )}

      <PlanCard plan={plan} s={s} editable={!started} />

      {started && (
        <div className="grid2">
          {!done && (
            <button className="btn" onClick={() => apply(running ? pause : start)}>
              {running ? '一時停止' : '再開'}
            </button>
          )}
          <button className="btn" onClick={() => setConfirmReset(true)} style={done ? { gridColumn: '1 / -1' } : undefined}>
            最初からやり直す
          </button>
        </div>
      )}

      <div className="primary-bar">
        {!started ? (
          <button className="btn btn-ai" onClick={() => apply(start)}>
            スタート（{SEG_LABEL[order[0]]}から）
          </button>
        ) : done ? (
          <button className="btn btn-ai" onClick={() => navigate('/')}>
            ホームへ戻る
          </button>
        ) : (
          <button className="btn btn-ai" onClick={() => apply((t, at) => nextSeg(start(t, at), at, order.length))}>
            {s.segIndex + 1 >= order.length ? '終了する' : `${SEG_LABEL[seg!]}を終えて ${SEG_LABEL[order[s.segIndex + 1]]}へ`}
          </button>
        )}
      </div>

      {confirmReset && (
        <ConfirmModal
          title="タイマーを最初に戻しますか"
          body="経過時間と各問の所要時間が消えます。"
          okLabel="最初に戻す"
          onOk={() => {
            apply(() => INITIAL_TIMER)
            setConfirmReset(false)
          }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  )
}

function PlanCard({ plan, s, editable }: { plan: TimerPlan; s: TimerState; editable: boolean }) {
  const order = segOrder(plan)
  const cps = checkpoints(plan)
  const total = planTotal(plan)
  const setPlan = (p: TimerPlan) => updateData((d) => ({ ...d, settings: { ...d.settings, timerPlan: p } }))
  const bump = (seg: SegId, d: number) => setPlan({ ...plan, minutes: { ...plan.minutes, [seg]: Math.max(0, Math.min(60, plan.minutes[seg] + d)) } })

  return (
    <div className="card">
      <h2>時間配分</h2>
      {editable && (
        <>
          <div className="seg" role="radiogroup" aria-label="解く順" style={{ marginRight: 0 }}>
            {(
              [
                ['kogyo', '工業（第4・5問）から'],
                ['number', '第1問から順に'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} role="radio" aria-checked={plan.order === v} className={plan.order === v ? 'on' : ''} onClick={() => setPlan({ ...plan, order: v })}>
                {label}
              </button>
            ))}
          </div>
          <div className="sub small" style={{ marginTop: 6 }}>
            得点源の工業簿記（40点）を先に確実に取り、残りの時間を商業簿記に回すのがおすすめ。目安は±で変えられます。
          </div>
        </>
      )}
      <div style={{ marginTop: 8 }}>
        {order.map((seg, i) => {
          const lap = s.laps[i]
          const target = plan.minutes[seg] * MIN
          const current = i === s.segIndex && !editable
          return (
            <div key={seg} className={`list-row timer-row${current ? ' current' : ''}`}>
              <span className="num sub small" style={{ width: '1.5em' }}>
                {i + 1}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{SEG_LABEL[seg]}</b>
                <span className="sub small">　〜{cps[i].at}分</span>
                <div className="sub small">{SEG_NOTE[seg]}</div>
              </span>
              {editable ? (
                <span className="stepper">
                  <button className="btn icon-btn" aria-label={`${SEG_LABEL[seg]}を1分減らす`} onClick={() => bump(seg, -1)}>
                    −
                  </button>
                  <span className="num" style={{ width: '3em', textAlign: 'center' }}>
                    {plan.minutes[seg]}分
                  </span>
                  <button className="btn icon-btn" aria-label={`${SEG_LABEL[seg]}を1分増やす`} onClick={() => bump(seg, 1)}>
                    +
                  </button>
                </span>
              ) : lap !== undefined ? (
                <span className={`num small${lap > target ? ' low-text' : ''}`} style={{ textAlign: 'right' }}>
                  {lap > target ? '×' : '✓'} {fmtClock(lap)}
                  <span className="sub">／{plan.minutes[seg]}分</span>
                </span>
              ) : (
                <span className="num small sub">{current ? '解答中' : `目安 ${plan.minutes[seg]}分`}</span>
              )}
            </div>
          )
        })}
      </div>
      {editable && (
        <div className={`small num${total === EXAM_MINUTES ? ' sub' : ' low-text'}`} style={{ marginTop: 8 }}>
          {total === EXAM_MINUTES ? `✓ 合計 ${total}分` : `× 合計 ${total}分（90分になるように調整してください）`}
        </div>
      )}
    </div>
  )
}
