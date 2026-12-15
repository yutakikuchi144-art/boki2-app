import { j, t, y } from './types'

const KOGYO = ['材料', '賃金・給料', '製造間接費', '仕掛品', '製品']

export default t('製造間接費', '工業', '第4問', [
  {
    id: 'oh-apply',
    title: '製造間接費の予定配賦',
    generate: (r) => {
      const hours = r.int(100, 400) * 100
      const rate = r.int(5, 30) * 100
      const budget = hours * rate
      const actualH = Math.round((hours / 12) * (r.int(85, 110) / 100) / 10) * 10
      return {
        text:
          `製造間接費は直接作業時間を基準に予定配賦している。年間の製造間接費予算は${y(budget)}、年間の予定直接作業時間（基準操業度）は${hours.toLocaleString()}時間である。` +
          `当月の実際直接作業時間は${actualH.toLocaleString()}時間であった。予定配賦を行う。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['仕掛品', actualH * rate]], [['製造間接費', actualH * rate]]),
        hints: ['予定配賦率 = 年間予算 ÷ 基準操業度。', '予定配賦額 = 予定配賦率 × 実際の作業時間。'],
        why: '実際の製造間接費は月末まで確定しないので、年初に決めた予定配賦率で製品に配賦する。製造間接費勘定から仕掛品勘定へ振り替える。',
        calc: [
          `予定配賦率：${y(budget)} ÷ ${hours.toLocaleString()}時間 = ${y(rate)}/時間`,
          `予定配賦額：${y(rate)} × ${actualH.toLocaleString()}時間 = ${y(actualH * rate)}`,
        ],
        confusables: ['製品', '製造間接費配賦差異'],
      }
    },
  },
  {
    id: 'oh-variance',
    title: '製造間接費配賦差異の振替',
    generate: (r) => {
      const applied = r.int(100, 500) * 10000
      const actual = applied + r.pick([-1, 1]) * r.int(1, 40) * 5000
      const diff = actual - applied
      return {
        text: `当月の製造間接費の予定配賦額は${y(applied)}、実際発生額は${y(actual)}であった。差額を製造間接費配賦差異勘定に振り替える。（使用する勘定：${KOGYO.join('、')}、製造間接費配賦差異）`,
        lines:
          diff > 0
            ? j([['製造間接費配賦差異', diff]], [['製造間接費', diff]])
            : j([['製造間接費', -diff]], [['製造間接費配賦差異', -diff]]),
        hints: ['製造間接費勘定の借方に実際額、貸方に予定配賦額が入っている。残高を差異勘定へ。', '実際 > 予定 なら借方差異（不利）。'],
        why: '製造間接費勘定には、借方に実際発生額、貸方に予定配賦額が記入されている。その差（残高）を配賦差異勘定に移して勘定を締める。実際が予定を上回れば、予定より多くかかった不利差異（借方差異）。',
        calc: [`差異：${y(applied)} − ${y(actual)} = ${diff > 0 ? `△${y(diff)}（不利・借方差異）` : `${y(-diff)}（有利・貸方差異）`}`],
        confusables: ['賃率差異', '売上原価'],
      }
    },
  },
  {
    id: 'oh-complete',
    title: '製品の完成',
    generate: (r) => {
      const m = r.int(20, 80) * 10000
      const l = r.int(20, 80) * 10000
      const o = r.int(10, 60) * 10000
      return {
        text: `製造指図書No.101の製品が完成した。集計された原価は、直接材料費${y(m)}、直接労務費${y(l)}、製造間接費（予定配賦額）${y(o)}である。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['製品', m + l + o]], [['仕掛品', m + l + o]]),
        hints: ['完成したら仕掛品から製品へ。'],
        why: '製造中の原価は仕掛品勘定に集まっている。完成したら、その製品の原価の合計を製品勘定（完成品の在庫）に振り替える。',
        calc: [`${y(m)} + ${y(l)} + ${y(o)} = ${y(m + l + o)}`],
        confusables: ['売上原価', '材料'],
      }
    },
  },
  {
    id: 'oh-sale',
    title: '製品の販売',
    generate: (r) => {
      const cost = r.int(50, 200) * 10000
      const price = Math.round((cost * r.int(13, 18)) / 10 / 10000) * 10000
      return {
        text: `完成済みの製品（製造原価${y(cost)}）を${y(price)}で販売し、代金は掛けとした。（使用する勘定：${KOGYO.join('、')}、売上原価、売掛金、売上）`,
        lines: j([['売掛金', price], ['売上原価', cost]], [['売上', price], ['製品', cost]]),
        hints: ['売上の計上と、売上原価への振替の2つを書く。'],
        why: '工業簿記では、販売のたびに製品の原価を売上原価に振り替える（売上原価対立法）。売った価格で売上を計上し、その製品の原価を製品勘定から売上原価へ移す。',
        calc: [`売上：${y(price)}`, `売上原価：${y(cost)}`],
        confusables: ['仕入', '仕掛品'],
      }
    },
  },
  {
    id: 'oh-variance-close',
    title: '配賦差異の売上原価への振替（年度末）',
    generate: (r) => {
      const x = r.int(1, 40) * 5000
      const unfav = r.bool()
      return {
        text: `会計年度末において、製造間接費配賦差異勘定に${unfav ? '借方' : '貸方'}残高${y(x)}がある。これを売上原価勘定に振り替える。（使用する勘定：${KOGYO.join('、')}、製造間接費配賦差異、売上原価）`,
        lines: unfav
          ? j([['売上原価', x]], [['製造間接費配賦差異', x]])
          : j([['製造間接費配賦差異', x]], [['売上原価', x]]),
        hints: ['借方残高（不利差異）は原価が予定より多かった分 → 売上原価を増やす。'],
        why: '原価差異は、予定で計算した原価と実際との差。年度末に売上原価に加減して、実際の原価に近づける。不利差異（借方残高）は売上原価に加算、有利差異（貸方残高）は減算する。',
        calc: [`${unfav ? '借方' : '貸方'}残高 ${y(x)} → 売上原価に${unfav ? '加算' : '減算'}`],
        confusables: ['製品', '仕掛品'],
      }
    },
  },
])
