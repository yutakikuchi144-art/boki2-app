// 答え合わせ後に出す図（ボックス図・シュラッター図・利益図表）。
// ボックス図とシュラッター図は大小関係を示す模式図で、縮尺は正確ではない。
import type { Figure, WipCell } from '../data/calc/types'

const n = (v: number) => v.toLocaleString('ja-JP', { maximumFractionDigits: 2 })
const cls = (v: number) => (v >= 0 ? 'fig-fav' : 'fig-unfav')
const word = (v: number) => (v >= 0 ? '有利' : '不利')
const amt = (v: number) => `${n(Math.abs(v))}円`

/** 複数行のテキスト（中央揃え） */
function Lines({ x, y, lines, size = 11, anchor = 'middle', className = 'fig-text' }: {
  x: number
  y: number
  lines: string[]
  size?: number
  anchor?: 'start' | 'middle' | 'end'
  className?: string
}) {
  const h = size + 3
  const top = y - ((lines.length - 1) * h) / 2
  return (
    <text x={x} y={top} fontSize={size} textAnchor={anchor} dominantBaseline="middle" className={className}>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? 0 : h}>
          {l}
        </tspan>
      ))}
    </text>
  )
}

function BoxFigure({ f }: { f: Extract<Figure, { kind: 'box' }> }) {
  const L = 72
  const B = 200
  const big = 320
  const small = 230
  const xs = f.stdQty >= f.actQty ? big : small
  const xa = f.actQty >= f.stdQty ? big : small
  const ys = f.stdPrice >= f.actPrice ? 40 : 92
  const ya = f.actPrice >= f.stdPrice ? 40 : 92
  const pTop = Math.min(ys, ya)
  const pBot = Math.max(ys, ya)
  const qL = Math.min(xs, xa)
  const qR = Math.max(xs, xa)
  return (
    <svg viewBox="0 0 360 250" className="figure" role="img" aria-label={`${f.costName}のボックス図`}>
      <rect x={L} y={ys} width={xs - L} height={B - ys} className="fig-std" />
      <Lines x={(L + Math.min(xs, xa)) / 2} y={(Math.max(ys, ya) + B) / 2} lines={['標準原価', amt(f.stdCost)]} />
      <rect x={L} y={pTop} width={xa - L} height={pBot - pTop} className={cls(f.price)} />
      <Lines x={(L + qL) / 2} y={(pTop + pBot) / 2} size={11} lines={[`${f.priceName} ${amt(f.price)}`, `（${word(f.price)}）`]} />
      <rect x={qL} y={ys} width={qR - qL} height={B - ys} className={cls(f.quantity)} />
      <Lines x={(qL + qR) / 2} y={(Math.max(ys, ya) + B) / 2} size={11} lines={[f.qtyName, amt(f.quantity), `（${word(f.quantity)}）`]} />
      {/* 軸 */}
      <line x1={L} y1={B} x2={345} y2={B} className="fig-axis" />
      <line x1={L} y1={B} x2={L} y2={18} className="fig-axis" />
      <text x={L + 4} y={16} fontSize={11} className="fig-sub">
        価格
      </text>
      <text x={345} y={B - 6} fontSize={11} textAnchor="end" className="fig-sub">
        {f.qtyUnit === 'kg' ? '消費量' : '作業時間'}
      </text>
      <Lines x={L - 6} y={ya} anchor="end" size={10} lines={['実際', `@${n(f.actPrice)}`]} className="fig-sub" />
      <Lines x={L - 6} y={ys} anchor="end" size={10} lines={['標準', `@${n(f.stdPrice)}`]} className="fig-sub" />
      <Lines x={xs} y={B + 20} size={10} lines={['標準', `${n(f.stdQty)}${f.qtyUnit}`]} className="fig-sub" />
      <Lines x={xa} y={B + 20} size={10} lines={['実際', `${n(f.actQty)}${f.qtyUnit}`]} className="fig-sub" />
    </svg>
  )
}

function ShutterFigure({ f }: { f: Extract<Figure, { kind: 'shutter' }> }) {
  const L = 64
  const B = 200
  const mid = 150
  const top = 100
  // 3つの操業度を小さい順に並べ、模式的な位置に置く
  const order = [f.stdHours, f.actHours, f.normalHours].sort((a, b) => a - b)
  const pos = (h: number) => [160, 235, 310][order.indexOf(h)]
  const xS = pos(f.stdHours)
  const xA = pos(f.actHours)
  const xN = pos(f.normalHours)
  const effL = Math.min(xS, xA)
  const effR = Math.max(xS, xA)
  const opL = Math.min(xA, xN)
  const opR = Math.max(xA, xN)
  return (
    <svg viewBox="0 0 360 250" className="figure" role="img" aria-label="製造間接費のシュラッター図">
      <rect x={L} y={top} width={xS - L} height={B - top} className="fig-std" />
      <Lines x={(L + 160) / 2} y={(top + B) / 2} lines={['標準配賦額', amt(f.applied)]} size={10} />
      <rect x={effL} y={top} width={effR - effL} height={B - top} className={cls(f.efficiency)} />
      <Lines x={(effL + effR) / 2} y={(mid + B) / 2 + 4} size={10} lines={['能率差異', amt(f.efficiency), `（${word(f.efficiency)}）`]} />
      <rect x={opL} y={top} width={opR - opL} height={mid - top} className={cls(f.operation)} />
      <Lines x={(opL + opR) / 2} y={(top + mid) / 2} size={10} lines={['操業度差異', `${amt(f.operation)} ${word(f.operation)}`]} />
      <rect x={L} y={52} width={xA - L} height={36} className={cls(f.budget)} />
      <Lines x={(L + xA) / 2} y={70} size={10} lines={[`予算差異 ${amt(f.budget)}（${word(f.budget)}）`, '実際時間の予算許容額 − 実際発生額']} />
      {/* 変動費と固定費の境目 */}
      <line x1={L} y1={mid} x2={330} y2={mid} className="fig-axis dashed" />
      <line x1={L} y1={B} x2={340} y2={B} className="fig-axis" />
      <line x1={L} y1={B} x2={L} y2={44} className="fig-axis" />
      {[xS, xA, xN].map((x) => (
        <line key={x} x1={x} y1={top} x2={x} y2={B} className="fig-axis dashed" />
      ))}
      <Lines x={L - 6} y={(top + mid) / 2} anchor="end" size={10} lines={['固定費率', `@${n(f.fixedRate)}`]} className="fig-sub" />
      <Lines x={L - 6} y={(mid + B) / 2} anchor="end" size={10} lines={['変動費率', `@${n(f.varRate)}`]} className="fig-sub" />
      <Lines x={xS} y={B + 20} size={10} lines={['標準', `${n(f.stdHours)}h`]} className="fig-sub" />
      <Lines x={xA} y={B + 20} size={10} lines={['実際', `${n(f.actHours)}h`]} className="fig-sub" />
      <Lines x={xN} y={B + 20} size={10} lines={['基準', `${n(f.normalHours)}h`]} className="fig-sub" />
    </svg>
  )
}

const man = (v: number) => `${(v / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万円`

function CvpFigure({ f }: { f: Extract<Figure, { kind: 'cvp' }> }) {
  const L = 40
  const R = 340
  const T = 24
  const B = 210
  const max = Math.max(f.sales, f.target ?? 0, f.bep) * 1.15
  const X = (v: number) => L + ((R - L) * v) / max
  const Y = (v: number) => B - ((B - T) * v) / max
  const vr = 1 - f.cmRatio / 100
  const costAt = (s: number) => f.fixed + vr * s
  const bx = X(f.bep)
  const by = Y(f.bep)
  const sx = X(f.sales)
  return (
    <svg viewBox="0 0 360 250" className="figure" role="img" aria-label="CVPの利益図表">
      {/* 損失（左）と利益（右）の領域 */}
      <polygon points={`${X(0)},${Y(0)} ${X(0)},${Y(f.fixed)} ${bx},${by}`} className="fig-unfav" />
      <polygon points={`${bx},${by} ${X(max)},${Y(max)} ${X(max)},${Y(costAt(max))}`} className="fig-fav" />
      <line x1={X(0)} y1={Y(f.fixed)} x2={X(max)} y2={Y(f.fixed)} className="fig-axis dashed" />
      <line x1={X(0)} y1={Y(0)} x2={X(max)} y2={Y(max)} className="fig-line ai" />
      <line x1={X(0)} y1={Y(f.fixed)} x2={X(max)} y2={Y(costAt(max))} className="fig-line or" />
      <text x={X(max) - 4} y={Y(max) + 14} fontSize={10} textAnchor="end" className="fig-text">
        売上高線
      </text>
      <text x={X(max) - 4} y={Y(costAt(max)) - 8} fontSize={10} textAnchor="end" className="fig-text">
        総原価線
      </text>
      <text x={X(max) - 4} y={Y(f.fixed) + 13} fontSize={10} textAnchor="end" className="fig-sub">
        固定費 {man(f.fixed)}
      </text>
      <circle cx={bx} cy={by} r={4} className="fig-dot" />
      <text x={bx - 6} y={by - 8} fontSize={10} textAnchor="end" className="fig-text">
        損益分岐点 {man(f.bep)}
      </text>
      <line x1={sx} y1={B} x2={sx} y2={Y(f.sales)} className="fig-axis dashed" />
      {sx - bx > 36 && (
        <>
          <line x1={bx} y1={B - 8} x2={sx} y2={B - 8} className="fig-line ai" />
          <text x={(bx + sx) / 2} y={B - 13} fontSize={10} textAnchor="middle" className="fig-text">
            安全余裕
          </text>
        </>
      )}
      {f.target && (
        <>
          <line x1={X(f.target)} y1={B} x2={X(f.target)} y2={T} className="fig-axis dashed" />
          <text x={X(f.target)} y={T - 6} fontSize={10} textAnchor="middle" className="fig-sub">
            目標 {man(f.target)}
          </text>
        </>
      )}
      <line x1={L} y1={B} x2={R} y2={B} className="fig-axis" />
      <line x1={L} y1={B} x2={L} y2={T} className="fig-axis" />
      <text x={sx} y={B + 16} fontSize={10} textAnchor="middle" className="fig-sub">
        当期 {man(f.sales)}
      </text>
      <text x={R} y={B + 32} fontSize={10} textAnchor="end" className="fig-sub">
        売上高 →
      </text>
    </svg>
  )
}

function WipFigure({ f }: { f: Extract<Figure, { kind: 'wip' }> }) {
  return (
    <>
      {f.boxes.map((b) => {
        const H = 34
        const top = 24
        const rows = Math.max(b.left.length, b.right.length)
        const height = top + rows * H + 8
        const cell = (c: WipCell, x: number, y: number, h: number, key: string) => (
          <g key={key}>
            <rect x={x} y={y} width={160} height={h} className={c.solve ? 'fig-fav' : 'fig-std'} />
            <text x={x + 6} y={y + h / 2} fontSize={11} dominantBaseline="middle" className="fig-text">
              {c.label} {c.qty}
            </text>
            {c.amount && (
              <text x={x + 154} y={y + h / 2} fontSize={11} textAnchor="end" dominantBaseline="middle" className={c.solve ? 'fig-solve' : 'fig-sub'}>
                {c.amount}
              </text>
            )}
          </g>
        )
        const lh = (rows * H) / b.left.length
        const rh = (rows * H) / b.right.length
        return (
          <svg key={b.title} viewBox={`0 0 340 ${height}`} className="figure" role="img" aria-label={`仕掛品（${b.title}）のボックス図`}>
            <text x={10} y={16} fontSize={12} fontWeight={700} className="fig-text">
              仕掛品（{b.title}）
            </text>
            {b.left.map((c, i) => cell(c, 10, top + i * lh, lh, `l${i}`))}
            {b.right.map((c, i) => cell(c, 170, top + i * rh, rh, `r${i}`))}
          </svg>
        )
      })}
    </>
  )
}

function TableFigure({ f }: { f: Extract<Figure, { kind: 'table' }> }) {
  return (
    <div className="fig-scroll">
      <table className="fig-table num">
        <thead>
          <tr>
            {f.head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {f.rows.map((row, i) => (
            <tr key={i} className={f.strong?.includes(i) ? 'strong' : undefined}>
              {row.map((v, k) => (
                <td key={k}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ApplyFigure({ f }: { f: Extract<Figure, { kind: 'applyChart' }> }) {
  // 左：実際の縮尺のグラフ、右：実際操業度での3つの金額を拡大した模式図
  const L = 40
  const R = 215
  const T = 20
  const B = 200
  const xmax = Math.max(f.normalHours, f.actHours) * 1.2
  const budgetAt = (h: number) => (f.budgetKind === 'fixed' ? f.monthlyFixed : f.monthlyFixed + f.varRate * h)
  const ymax = Math.max(f.rate * xmax, budgetAt(xmax), f.actual) * 1.05
  const X = (h: number) => L + ((R - L) * h) / xmax
  const Y = (v: number) => B - ((B - T) * v) / ymax
  const ladder = [
    { key: 'actual', label: '実際発生額', v: f.actual },
    { key: 'allowed', label: f.budgetKind === 'fixed' ? '月間予算' : '予算許容額', v: f.allowed },
    { key: 'applied', label: '予定配賦額', v: f.applied },
  ].sort((a, b) => b.v - a.v)
  const pos: Record<string, number> = {}
  ladder.forEach((it, i) => (pos[it.key] = 50 + i * 60))
  const LX = 262
  // 2つの差異は重なることがあるので、別々の列に描く
  const seg = (a: string, b: string, v: number, label: string, x: number) => {
    const y1 = Math.min(pos[a], pos[b])
    const y2 = Math.max(pos[a], pos[b])
    return (
      <g>
        <line x1={x} y1={y1} x2={x} y2={y2} strokeWidth={5} className={v >= 0 ? 'fig-line ai' : 'fig-line or'} />
        <text x={LX - 15} y={(y1 + y2) / 2} fontSize={9} textAnchor="end" dominantBaseline="middle" className="fig-text">
          {label}
        </text>
      </g>
    )
  }
  return (
    <svg viewBox="0 0 360 240" className="figure" role="img" aria-label="予定配賦の差異の図">
      <line x1={X(0)} y1={Y(0)} x2={X(xmax)} y2={Y(f.rate * xmax)} className="fig-line ai" />
      <line x1={X(0)} y1={Y(budgetAt(0))} x2={X(xmax)} y2={Y(budgetAt(xmax))} className="fig-line or" />
      <text x={X(xmax * 0.42) - 4} y={Y(f.rate * xmax * 0.42) - 4} fontSize={9} textAnchor="end" className="fig-text">
        予定配賦額
      </text>
      <text x={X(xmax * 0.08)} y={Y(budgetAt(xmax * 0.08)) - 6} fontSize={9} className="fig-text">
        {f.budgetKind === 'fixed' ? '予算（固定）' : '予算（公式法）'}
      </text>
      <line x1={X(f.normalHours)} y1={B} x2={X(f.normalHours)} y2={T} className="fig-axis dashed" />
      <line x1={X(f.actHours)} y1={B} x2={X(f.actHours)} y2={Y(Math.max(f.actual, f.applied, f.allowed))} className="fig-axis dashed" />
      <circle cx={X(f.actHours)} cy={Y(f.actual)} r={3.5} className="fig-dot" />
      <line x1={L} y1={B} x2={R + 5} y2={B} className="fig-axis" />
      <line x1={L} y1={B} x2={L} y2={T} className="fig-axis" />
      <Lines x={X(f.actHours)} y={B + 18} size={9} lines={['実際', `${n(f.actHours)}h`]} className="fig-sub" />
      <text x={X(f.normalHours)} y={T - 6} fontSize={9} textAnchor="middle" className="fig-sub">
        基準 {n(f.normalHours)}h
      </text>
      {/* 拡大図 */}
      <rect x={214} y={22} width={144} height={176} rx={8} className="fig-std" />
      <text x={290} y={36} fontSize={9} textAnchor="middle" className="fig-sub">
        実際操業度での拡大図
      </text>
      <line x1={LX} y1={pos[ladder[0].key]} x2={LX} y2={pos[ladder[2].key]} className="fig-axis" />
      {seg('actual', 'allowed', f.budget, '予算', LX - 9)}
      {seg('allowed', 'applied', f.operation, '操業度', LX)}
      {ladder.map((it) => (
        <g key={it.key}>
          <line x1={LX - 4} y1={pos[it.key]} x2={LX + 4} y2={pos[it.key]} className="fig-axis" />
          <Lines x={LX + 8} y={pos[it.key]} anchor="start" size={9} lines={[it.label, n(it.v)]} />
        </g>
      ))}
    </svg>
  )
}

const CAPTION: Record<Figure['kind'], string> = {
  box: '大小関係を表す模式図（縮尺は正確ではありません）。藍は有利差異、橙は不利差異。',
  shutter: '大小関係を表す模式図（縮尺は正確ではありません）。藍は有利差異、橙は不利差異。',
  cvp: '藍の三角が利益、橙の三角が損失の範囲。',
  wip: '藍の欄が計算で求める月末仕掛品。完成品原価は「左の合計 − 月末仕掛品（− 評価額）」で出す。',
  table: '',
  applyChart: '左は実際の縮尺、右は実際操業度での3つの金額の拡大図（間隔は模式的）。藍は有利差異、橙は不利差異。',
}

export function CalcFigure({ figure }: { figure: Figure }) {
  return (
    <div>
      {figure.kind === 'box' && <BoxFigure f={figure} />}
      {figure.kind === 'shutter' && <ShutterFigure f={figure} />}
      {figure.kind === 'cvp' && <CvpFigure f={figure} />}
      {figure.kind === 'wip' && <WipFigure f={figure} />}
      {figure.kind === 'table' && <TableFigure f={figure} />}
      {figure.kind === 'applyChart' && <ApplyFigure f={figure} />}
      <div className="sub small">{CAPTION[figure.kind]}</div>
    </div>
  )
}
