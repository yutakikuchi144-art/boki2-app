// 連結ステップ練習（第2問）：1つの設例を6ステップで進める。数字は毎回変わる。
import type { Figure } from './calc/types'
import type { CalcField } from './calc/types'
import { j, y, type Line } from './journal/types'
import { consolidate, type ConsInput, type ConsResult } from '../lib/consolidation'
import type { Rng } from '../lib/rng'

export const CONS_ID = 'cons-6steps'
export const CONS_TOPIC = '連結'

/** 上部の6つの丸に出すステップ名 */
export const CONS_STEP_NAMES = ['タイムテーブル', '開始仕訳', 'のれん償却', '利益の振替', '配当の修正', '未実現利益'] as const

export interface ConsStep {
  /** 記録用の問題ID（cons-s1〜cons-s7） */
  id: string
  /** 何番目の丸か（0〜5） */
  circle: number
  title: string
  instruction: string
  fields?: CalcField[]
  lines?: Line[]
  hints: string[]
  why: string
  calc: string[]
  confusables?: string[]
}

export interface ConsScenario {
  input: ConsInput
  result: ConsResult
  text: string
  table: [string, string][]
  timetable: Extract<Figure, { kind: 'table' }>
  steps: ConsStep[]
}

const n = (v: number) => v.toLocaleString('ja-JP')

const CONS_ACCOUNTS = [
  '資本金当期首残高', '利益剰余金当期首残高', '非支配株主持分当期首残高', '非支配株主持分当期変動額',
  '非支配株主に帰属する当期純利益', 'のれん', '子会社株式', 'のれん償却', '受取配当金', '剰余金の配当', '売上高', '売上原価', '商品',
]

export function makeInput(r: Rng): ConsInput {
  const sharePct = r.pick([60, 70, 80])
  const capital = r.int(30, 100) * 10000
  const re0 = r.int(10, 50) * 10000
  const goodwill = r.int(1, 10) * 10000
  const cost = ((capital + re0) * sharePct) / 100 + goodwill
  const prevNetIncome = r.int(5, 20) * 10000
  const netIncome = r.int(5, 25) * 10000
  const side = () => {
    const sales = r.int(20, 60) * 10000
    return { sales, inventory: r.int(2, Math.min(10, sales / 10000 - 1)) * 10000, marginPct: r.pick([20, 25, 30]) }
  }
  return {
    cost,
    sharePct,
    capital,
    re0,
    prevNetIncome,
    prevDividend: r.int(1, 4) * 10000,
    netIncome,
    dividend: r.int(1, 5) * 10000,
    amortYears: 10,
    down: side(),
    up: side(),
  }
}

export function makeScenario(r: Rng): ConsScenario {
  const o = makeInput(r)
  const c = consolidate(o)
  const s = o.sharePct
  const ns = 100 - s
  const timetable: ConsScenario['timetable'] = {
    kind: 'table',
    head: ['', '支配獲得日\n×1/3/31', '前期末\n×2/3/31', '当期末\n×3/3/31'],
    rows: [
      ['（期中の純利益）', '', `+${n(o.prevNetIncome)}`, `+${n(o.netIncome)}`],
      ['（期中の配当）', '', `−${n(o.prevDividend)}`, `−${n(o.dividend)}`],
      ['資本金', n(o.capital), n(o.capital), n(o.capital)],
      ['利益剰余金', n(o.re0), n(c.re1), n(c.re2)],
      ['純資産合計', n(c.equity0), n(o.capital + c.re1), n(o.capital + c.re2)],
      [`非支配株主持分（${ns}%）`, n(c.nci0), n(c.nci1), n(c.nci2)],
      ['のれん（未償却残高）', n(c.goodwill), n(c.goodwill - c.amort), n(c.goodwillEnd)],
    ],
    strong: [5],
  }

  const steps: ConsStep[] = [
    {
      id: 'cons-s1',
      circle: 0,
      title: 'タイムテーブル',
      instruction: '子会社（S社）の純資産の推移をタイムテーブルにまとめ、次の金額を求めなさい。以降のステップではこの表を見ながら仕訳する。',
      fields: [
        { id: 'equity0', label: '支配獲得日のS社の純資産', unit: '円', answer: c.equity0 },
        { id: 'goodwill', label: 'のれん', unit: '円', answer: c.goodwill, final: true },
        { id: 'nci0', label: '支配獲得日の非支配株主持分', unit: '円', answer: c.nci0, final: true },
        { id: 'amort', label: 'のれんの1年分の償却額', unit: '円', answer: c.amort },
        { id: 'nci1', label: '当期首（前期末）の非支配株主持分', unit: '円', answer: c.nci1 },
        { id: 'nci2', label: '当期末の非支配株主持分（未実現利益の調整前）', unit: '円', answer: c.nci2, final: true },
      ],
      hints: [
        `のれん ＝ 子会社株式の取得原価 − 支配獲得日の純資産 × ${s}%。非支配株主持分 ＝ 純資産 × ${ns}%。`,
        '利益剰余金は「＋当期純利益 − 配当」で毎期変わる。非支配株主持分は各時点の純資産 × 非支配株主の持分割合。',
      ],
      why:
        '連結では、親会社の投資（子会社株式）と子会社の資本を相殺する。親会社の持分を超えて支払った額がのれん、親会社以外の株主の持分が非支配株主持分になる。' +
        'タイムテーブルで子会社の純資産の推移を先に整理しておくと、開始仕訳や利益の振替の金額がすぐ出せる。',
      calc: [
        `支配獲得日の純資産：${n(o.capital)} ＋ ${n(o.re0)} ＝ ${y(c.equity0)}`,
        `のれん：${n(o.cost)} − ${n(c.equity0)} × ${s}% ＝ ${y(c.goodwill)}`,
        `非支配株主持分：${n(c.equity0)} × ${ns}% ＝ ${y(c.nci0)}`,
        `のれん償却額：${n(c.goodwill)} ÷ ${o.amortYears}年 ＝ ${y(c.amort)}`,
        `前期末の利益剰余金：${n(o.re0)} ＋ ${n(o.prevNetIncome)} − ${n(o.prevDividend)} ＝ ${y(c.re1)} → 非支配株主持分 (${n(o.capital)} ＋ ${n(c.re1)}) × ${ns}% ＝ ${y(c.nci1)}`,
        `当期末の利益剰余金：${n(c.re1)} ＋ ${n(o.netIncome)} − ${n(o.dividend)} ＝ ${y(c.re2)} → 非支配株主持分 (${n(o.capital)} ＋ ${n(c.re2)}) × ${ns}% ＝ ${y(c.nci2)}`,
      ],
    },
    {
      id: 'cons-s2',
      circle: 1,
      title: '開始仕訳',
      instruction: '当期（×3年3月期）の連結にあたって、前期までの連結修正をまとめた開始仕訳を行いなさい。純資産の科目は「当期首残高」を付けた科目を使う。',
      lines: j(
        [['資本金当期首残高', c.opening.capital], ['利益剰余金当期首残高', c.opening.re], ['のれん', c.opening.goodwill]],
        [['子会社株式', c.opening.investment], ['非支配株主持分当期首残高', c.opening.nci]],
      ),
      hints: [
        '支配獲得日の「投資と資本の相殺」に、前期の連結修正（のれん償却・利益の振替・配当の修正）を加える。前期の損益項目はすべて「利益剰余金当期首残高」にまとめる。',
        `利益剰余金当期首残高 ＝ 支配獲得日の利益剰余金 ＋ 前期ののれん償却 ＋ 前期の利益剰余金の増加 × ${ns}%。のれんは1年分償却した残り。`,
      ],
      why:
        '連結財務諸表は毎期、親会社と子会社の個別財務諸表を合算して作り直すので、前期までに行った連結修正も当期にもう一度行う必要がある。それをまとめたのが開始仕訳。' +
        '前期ののれん償却や非支配株主への利益の振替は、当期から見れば過去の損益なので、すべて利益剰余金当期首残高で調整する。非支配株主持分は前期末の金額になる。',
      calc: [
        `資本金当期首残高：${y(o.capital)}`,
        `利益剰余金当期首残高：${n(o.re0)} ＋ のれん償却 ${n(c.amort)} ＋ (${n(c.re1)} − ${n(o.re0)}) × ${ns}% ＝ ${y(c.opening.re)}`,
        `のれん：${n(c.goodwill)} − ${n(c.amort)} ＝ ${y(c.opening.goodwill)}`,
        `子会社株式：${y(o.cost)}`,
        `非支配株主持分当期首残高：タイムテーブルの前期末 ${y(c.nci1)}`,
        `検算：借方 ${n(c.opening.capital + c.opening.re + c.opening.goodwill)} ＝ 貸方 ${n(c.opening.investment + c.opening.nci)}`,
      ],
      confusables: ['利益剰余金当期首残高', '非支配株主持分当期変動額', '資本金当期首残高'],
    },
    {
      id: 'cons-s3',
      circle: 2,
      title: 'のれんの償却',
      instruction: '当期ののれんの償却を行いなさい。',
      lines: j([['のれん償却', c.amort]], [['のれん', c.amort]]),
      hints: [`のれん ${n(c.goodwill)}円を${o.amortYears}年で定額法により償却する。`],
      why: 'のれんは、子会社の超過収益力に対して支払った対価。効果が続くと考える期間（20年以内）で規則的に償却し、のれん償却（販売費及び一般管理費）にする。',
      calc: [`${n(c.goodwill)} ÷ ${o.amortYears}年 ＝ ${y(c.amort)}`],
      confusables: ['利益剰余金当期首残高', '子会社株式'],
    },
    {
      id: 'cons-s4',
      circle: 3,
      title: '子会社の当期純利益の振替',
      instruction: '子会社の当期純利益のうち、非支配株主に帰属する分を振り替えなさい。',
      lines: j([['非支配株主に帰属する当期純利益', c.nciProfit]], [['非支配株主持分当期変動額', c.nciProfit]]),
      hints: [`S社の当期純利益 ${n(o.netIncome)}円のうち、${ns}%は非支配株主のもの。`],
      why:
        '連結P/Lでは子会社の利益を100%合算しているが、そのうち非支配株主の持分に当たる分は親会社株主のものではない。そこで「非支配株主に帰属する当期純利益」として差し引き、同額だけ非支配株主持分を増やす。',
      calc: [`${n(o.netIncome)} × ${ns}% ＝ ${y(c.nciProfit)}`],
      confusables: ['非支配株主持分当期首残高', '利益剰余金当期首残高'],
    },
    {
      id: 'cons-s5',
      circle: 4,
      title: '配当金の修正',
      instruction: '子会社が当期に行った配当金の修正を行いなさい。',
      lines: j([['受取配当金', c.dividendParent], ['非支配株主持分当期変動額', c.dividendNci]], [['剰余金の配当', o.dividend]]),
      hints: [`S社の配当 ${n(o.dividend)}円のうち、${s}%は親会社が受け取り（受取配当金）、${ns}%は非支配株主に支払われた。`, '子会社の配当（剰余金の配当）を取り消し、親会社の受取配当金と非支配株主持分の減少に振り分ける。'],
      why:
        '子会社から親会社への配当は、グループ内でお金が移っただけなので、親会社の受取配当金と子会社の剰余金の配当を相殺する。非支配株主への配当は、非支配株主の持分が外に出ていったものなので、非支配株主持分を減らす。',
      calc: [`受取配当金：${n(o.dividend)} × ${s}% ＝ ${y(c.dividendParent)}`, `非支配株主持分当期変動額：${n(o.dividend)} × ${ns}% ＝ ${y(c.dividendNci)}`],
      confusables: ['利益剰余金当期首残高', '非支配株主に帰属する当期純利益', '未払配当金'],
    },
    {
      id: 'cons-s6',
      circle: 5,
      title: '未実現利益の消去（ダウンストリーム）',
      instruction:
        `当期にP社はS社に商品を${y(o.down.sales)}販売した（P社の売上総利益率${o.down.marginPct}%）。S社の期末商品のうち${y(o.down.inventory)}はP社から仕入れたものである。` +
        '内部取引の相殺と、期末商品に含まれる未実現利益の消去を行いなさい（2つの仕訳は相殺せずに書く）。',
      lines: j([['売上高', o.down.sales], ['売上原価', c.downUnrealized]], [['売上原価', o.down.sales], ['商品', c.downUnrealized]]),
      hints: ['グループ内の売上と仕入（売上原価）は相殺する：売上高／売上原価。', `期末商品 ${n(o.down.inventory)}円には、P社が付けた利益（${o.down.marginPct}%）が含まれている。これを商品から差し引き、売上原価を増やす。`],
      why:
        'グループ内の売買は、外部に売れるまでは利益が実現していない。子会社の期末商品に含まれる親会社の利益（未実現利益）は、商品を減らし売上原価を増やして消去する。' +
        '親会社が売った（ダウンストリーム）ので、消去した利益はすべて親会社株主が負担し、非支配株主には配分しない。',
      calc: [`内部取引：${y(o.down.sales)}を相殺`, `未実現利益：${n(o.down.inventory)} × ${o.down.marginPct}% ＝ ${y(c.downUnrealized)}`],
      confusables: ['仕入', '売上', '非支配株主持分当期変動額'],
    },
    {
      id: 'cons-s7',
      circle: 5,
      title: '未実現利益の消去（アップストリーム）',
      instruction:
        `当期にS社はP社に商品を${y(o.up.sales)}販売した（S社の売上総利益率${o.up.marginPct}%）。P社の期末商品のうち${y(o.up.inventory)}はS社から仕入れたものである。` +
        '内部取引の相殺と未実現利益の消去を行い、非支配株主への負担も仕訳しなさい（仕訳は相殺せずに書く）。',
      lines: j(
        [['売上高', o.up.sales], ['売上原価', c.upUnrealized], ['非支配株主持分当期変動額', c.upNci]],
        [['売上原価', o.up.sales], ['商品', c.upUnrealized], ['非支配株主に帰属する当期純利益', c.upNci]],
      ),
      hints: [
        `ダウンストリームと同じく、内部取引の相殺と未実現利益（${n(o.up.inventory)} × ${o.up.marginPct}%）の消去を行う。`,
        `子会社が売った（アップストリーム）ので、消去した利益の${ns}%は非支配株主にも負担させる：非支配株主持分当期変動額／非支配株主に帰属する当期純利益。`,
      ],
      why:
        '子会社が付けた未実現利益を消去すると子会社の利益が減る。子会社の利益は持分割合で親会社株主と非支配株主に分けているので、消去した分も持分割合で負担させる。' +
        'そのため非支配株主の持分に当たる額だけ、非支配株主に帰属する当期純利益と非支配株主持分を減らす。',
      calc: [
        `内部取引：${y(o.up.sales)}を相殺`,
        `未実現利益：${n(o.up.inventory)} × ${o.up.marginPct}% ＝ ${y(c.upUnrealized)}`,
        `非支配株主の負担：${n(c.upUnrealized)} × ${ns}% ＝ ${y(c.upNci)}`,
        `当期末の非支配株主持分：${n(c.nci2)} − ${n(c.upNci)} ＝ ${y(c.nciEnd)}`,
      ],
      confusables: ['仕入', '売上', '非支配株主持分当期首残高'],
    },
  ]

  return {
    input: o,
    result: c,
    text:
      `P社は×1年3月31日にS社の発行済株式の${s}%を${y(o.cost)}で取得し、支配を獲得した。のれんは支配獲得の翌年度から${o.amortYears}年間で定額法により償却する。` +
      '当期は×2年4月1日〜×3年3月31日（支配獲得後2年目）である。',
    table: [
      ['S社の純資産（×1/3/31）', `資本金 ${y(o.capital)}、利益剰余金 ${y(o.re0)}`],
      ['S社の前期（×2年3月期）', `当期純利益 ${y(o.prevNetIncome)}、配当 ${y(o.prevDividend)}`],
      ['S社の当期（×3年3月期）', `当期純利益 ${y(o.netIncome)}、配当 ${y(o.dividend)}`],
    ],
    timetable,
    steps,
  }
}

/** 科目選択の「よく使う」に並べる連結の科目 */
export const CONS_COMMON = CONS_ACCOUNTS
