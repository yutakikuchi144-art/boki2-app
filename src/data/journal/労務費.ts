import { j, t, y } from './types'

const KOGYO = ['材料', '賃金・給料', '製造間接費', '仕掛品', '製品']

export default t('労務費', '工業', '第4問', [
  {
    id: 'labor-pay',
    title: '賃金の支給',
    generate: (r) => {
      const gross = r.int(100, 500) * 10000
      const wh = Math.round((gross * r.int(5, 12)) / 100 / 1000) * 1000
      return {
        text: `当月の賃金総額${y(gross)}から源泉所得税等の預り金${y(wh)}を差し引き、残額を当座預金口座から支払った。（使用する勘定：${KOGYO.join('、')}、預り金、当座預金）`,
        lines: j([['賃金・給料', gross]], [['預り金', wh], ['当座預金', gross - wh]]),
        hints: ['支給総額を賃金・給料勘定の借方へ。'],
        why: '支払った賃金は、いったん賃金・給料勘定に集める（どの製品の原価になるかは、消費の段階で振り分ける）。差し引いた源泉所得税等は会社が預かっているだけなので預り金（負債）。',
        calc: [`支払額：${y(gross)} − ${y(wh)} = ${y(gross - wh)}`],
        confusables: ['仕掛品', '製造間接費', '未払金'],
      }
    },
  },
  {
    id: 'labor-direct-consume',
    title: '直接工賃金の消費（予定賃率）',
    generate: (r) => {
      const rate = r.int(10, 30) * 100
      const dh = r.int(50, 300) * 10
      const ih = r.int(5, 40) * 10
      const idle = r.int(1, 10) * 10
      return {
        text:
          `当月の直接工の作業時間は、直接作業時間${dh.toLocaleString()}時間、間接作業時間${ih}時間、手待時間${idle}時間であった。` +
          `予定賃率@${y(rate)}で消費額を計上する。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['仕掛品', dh * rate], ['製造間接費', (ih + idle) * rate]], [['賃金・給料', (dh + ih + idle) * rate]]),
        hints: ['直接工でも、直接作業の分だけが直接労務費。', '間接作業と手待時間は間接労務費 → 製造間接費。'],
        why: '特定の製品の加工に使った直接作業時間だけが製品に直接集計できる直接労務費（仕掛品）。間接作業や手待時間（材料待ちなど）は特定の製品に結びつかないので、間接労務費として製造間接費に入れる。',
        calc: [
          `直接労務費：${dh.toLocaleString()}時間 × ${y(rate)} = ${y(dh * rate)}`,
          `間接労務費：(${ih} + ${idle})時間 × ${y(rate)} = ${y((ih + idle) * rate)}`,
        ],
        confusables: ['売上原価', '賃率差異'],
      }
    },
  },
  {
    id: 'labor-rate-variance',
    title: '賃率差異',
    generate: (r) => {
      const planned = r.int(100, 400) * 10000
      const actual = planned + r.pick([-1, 1]) * r.int(1, 40) * 5000
      const diff = actual - planned
      return {
        text: `直接工の当月の予定消費額は${y(planned)}で計上済みである。当月の実際消費額（当月支給額 − 前月未払額 + 当月未払額）は${y(actual)}であった。差額を賃率差異勘定に振り替える。（使用する勘定：${KOGYO.join('、')}、賃率差異）`,
        lines:
          diff > 0
            ? j([['賃率差異', diff]], [['賃金・給料', diff]])
            : j([['賃金・給料', -diff]], [['賃率差異', -diff]]),
        hints: ['実際 > 予定 なら不利差異（借方）。', '賃金・給料勘定に残ったズレを差異勘定へ移す。'],
        why: '予定賃率で消費額を計上すると、実際の消費額との差が賃金・給料勘定に残る。これを賃率差異に移す。実際が予定より多ければ不利差異で借方。',
        calc: [`差異：${y(planned)} − ${y(actual)} = ${diff > 0 ? `△${y(diff)}（不利・借方差異）` : `${y(-diff)}（有利・貸方差異）`}`],
        confusables: ['材料消費価格差異', '製造間接費配賦差異'],
      }
    },
  },
  {
    id: 'labor-indirect',
    title: '間接工賃金の消費',
    generate: (r) => {
      const paid = r.int(50, 200) * 10000
      const prev = r.int(5, 30) * 10000
      const cur = r.int(5, 30) * 10000
      const amt = paid - prev + cur
      return {
        text: `間接工について、当月の賃金支給額は${y(paid)}、前月末の未払額は${y(prev)}、当月末の未払額は${y(cur)}であった。当月の消費額を計上する。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['製造間接費', amt]], [['賃金・給料', amt]]),
        hints: ['当月の消費額 = 当月支給額 − 前月未払額 + 当月未払額。', '間接工の賃金は全額が間接労務費。'],
        why: '支給額には前月分が含まれ、当月分の一部はまだ払われていない。そこで前月未払分を引き、当月未払分を足して当月に働いた分を出す。間接工の賃金は特定の製品に結びつかないので製造間接費。',
        calc: [`${y(paid)} − ${y(prev)} + ${y(cur)} = ${y(amt)}`],
        confusables: ['仕掛品', '未払費用'],
      }
    },
  },
])
