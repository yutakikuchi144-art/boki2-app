import { j, t, y } from './types'

const usd = (n: number) => `${n.toLocaleString('en-US')}ドル`

export default t('外貨建取引', '商業', '第1問', [
  {
    id: 'fx-import-advance',
    title: '輸入（前払金あり）',
    generate: (r) => {
      const total = r.int(10, 60) * 100
      const adv = r.int(1, 4) * 100
      const r1 = r.int(135, 150)
      const r2 = r1 + r.pick([-1, 1]) * r.int(1, 6)
      const advYen = adv * r1
      const rest = (total - adv) * r2
      return {
        text:
          `米国の仕入先から商品${usd(total)}を輸入し、先に支払っていた手付金${usd(adv)}（支払時の為替相場1ドル${r1}円）を差し引いた残額は掛けとした。` +
          `輸入時の為替相場は1ドル${r2}円である。`,
        lines: j([['仕入', advYen + rest]], [['前払金', advYen], ['買掛金', rest]]),
        hints: ['前払金は支払った時の相場のまま（換算し直さない）。', '残額だけを輸入時の相場で換算する。'],
        why: '前払金はすでに円で支払い済みなので、その金額のまま仕入に充てる。まだ払っていない残額（買掛金）を取引日の相場で換算し、両者の合計が仕入の金額になる。',
        calc: [
          `前払金：${usd(adv)} × ${r1}円 = ${y(advYen)}`,
          `買掛金：(${usd(total)} − ${usd(adv)}) × ${r2}円 = ${y(rest)}`,
          `仕入：${y(advYen)} + ${y(rest)} = ${y(advYen + rest)}`,
        ],
        confusables: ['為替差損益', '未払金'],
      }
    },
  },
  {
    id: 'fx-settle-payable',
    title: '買掛金の決済',
    generate: (r) => {
      const amt = r.int(10, 60) * 100
      const r1 = r.int(135, 150)
      const r2 = r1 + r.pick([-1, 1]) * r.int(1, 6)
      const book = amt * r1
      const pay = amt * r2
      const diff = pay - book
      return {
        text: `輸入時に計上した買掛金${usd(amt)}（計上時の為替相場1ドル${r1}円）を、当座預金口座から支払った。決済時の為替相場は1ドル${r2}円である。`,
        lines: j(
          [['買掛金', book], ...(diff > 0 ? ([['為替差損益', diff]] as [string, number][]) : [])],
          [['当座預金', pay], ...(diff < 0 ? ([['為替差損益', -diff]] as [string, number][]) : [])],
        ),
        hints: ['買掛金は計上したときの円の金額で消す。', '実際に払った円との差は為替差損益。'],
        why: `帳簿の買掛金は${r1}円で換算されているので、その金額で消す。実際の支払額は決済日の相場で決まるため差が生じ、多く払えば為替差損（借方）、少なく済めば為替差益（貸方）になる。`,
        calc: [
          `帳簿の買掛金：${usd(amt)} × ${r1}円 = ${y(book)}`,
          `支払額：${usd(amt)} × ${r2}円 = ${y(pay)}`,
          `差額：${y(pay)} − ${y(book)} = ${diff > 0 ? `${y(diff)}（差損・借方）` : `△${y(-diff)}（差益・貸方）`}`,
        ],
        confusables: ['支払手数料', '仕入'],
      }
    },
  },
  {
    id: 'fx-yearend-receivable',
    title: '売掛金の期末換算',
    generate: (r) => {
      const amt = r.int(10, 60) * 100
      const hr = r.int(135, 150)
      const cr = hr + r.pick([-1, 1]) * r.int(1, 6)
      const diff = amt * (cr - hr)
      return {
        text: `決算にあたり、外貨建ての売掛金${usd(amt)}（取引時の為替相場1ドル${hr}円で換算済み）を決算時の為替相場1ドル${cr}円で換算替えする。`,
        lines:
          diff > 0
            ? j([['売掛金', diff]], [['為替差損益', diff]])
            : j([['為替差損益', -diff]], [['売掛金', -diff]]),
        hints: ['売掛金・買掛金などの外貨建ての金銭債権債務は、決算時の相場で換算し直す。', '売掛金（資産）が増えれば差益、減れば差損。'],
        why: '外貨建ての売掛金は、決算日にいくらの円になるかを示すため決算時の為替相場（CR）で換算し直す。資産が増えれば為替差益、減れば為替差損。（商品や前払金などは換算し直さない）',
        calc: [
          `換算前：${usd(amt)} × ${hr}円 = ${y(amt * hr)}`,
          `換算後：${usd(amt)} × ${cr}円 = ${y(amt * cr)}`,
          `差額：${diff > 0 ? `${y(diff)}（売掛金増加 → 差益）` : `△${y(-diff)}（売掛金減少 → 差損）`}`,
        ],
        confusables: ['売上', '前受金'],
      }
    },
  },
  {
    id: 'fx-forward-at-transaction',
    title: '為替予約（取引と同時に予約）',
    generate: (r) => {
      const amt = r.int(10, 60) * 100
      const sr = r.int(135, 150)
      const fr = sr - r.int(1, 5)
      return {
        text: `米国の得意先に商品${usd(amt)}を掛けで輸出し、同時に代金の受取りについて1ドル${fr}円で為替予約を付した。輸出時の直物為替相場は1ドル${sr}円である。振当処理による。`,
        lines: j([['売掛金', amt * fr]], [['売上', amt * fr]]),
        hints: ['取引と同時に予約したら、予約レート（先物相場）で換算する。'],
        why: '為替予約で受け取る円の金額が確定しているので、売掛金も売上も予約レートで換算する。この売掛金は決算時に換算し直さない。',
        calc: [`${usd(amt)} × ${fr}円（予約レート） = ${y(amt * fr)}`],
        confusables: ['為替差損益', '前受金'],
      }
    },
  },
  {
    id: 'fx-forward-after',
    title: '為替予約（取引後に予約）',
    generate: (r) => {
      const amt = r.int(10, 60) * 100
      const hr = r.int(135, 150)
      const fr = hr + r.pick([-1, 1]) * r.int(1, 5)
      const diff = amt * (fr - hr)
      return {
        text: `先月、商品${usd(amt)}を掛けで輸出し、取引時の為替相場1ドル${hr}円で売掛金を計上した。本日、この売掛金について1ドル${fr}円で為替予約を付した。振当処理により、差額は当期の損益とする。`,
        lines:
          diff > 0
            ? j([['売掛金', diff]], [['為替差損益', diff]])
            : j([['為替差損益', -diff]], [['売掛金', -diff]]),
        hints: ['予約した時点で、売掛金を予約レートで換算し直す。', '売上は直さない。差額は為替差損益。'],
        why: '予約で受け取る円が確定したので、売掛金を予約レートの金額に修正する。売上はすでに取引時に確定しているので直さず、差額を為替差損益とする。',
        calc: [`差額：${usd(amt)} × (${fr}円 − ${hr}円) = ${diff > 0 ? y(diff) : `△${y(-diff)}`}`],
        confusables: ['売上'],
      }
    },
  },
  {
    id: 'fx-export-advance',
    title: '輸出（前受金あり）',
    generate: (r) => {
      const total = r.int(10, 60) * 100
      const adv = r.int(1, 4) * 100
      const r1 = r.int(135, 150)
      const r2 = r1 + r.pick([-1, 1]) * r.int(1, 6)
      return {
        text:
          `米国の得意先に商品${usd(total)}を輸出し、先に受け取っていた手付金${usd(adv)}（受取時の為替相場1ドル${r1}円）を差し引いた残額は掛けとした。` +
          `輸出時の為替相場は1ドル${r2}円である。`,
        lines: j([['前受金', adv * r1], ['売掛金', (total - adv) * r2]], [['売上', adv * r1 + (total - adv) * r2]]),
        hints: ['前受金は受け取った時の相場のまま。', '売掛金だけ輸出時の相場で換算する。'],
        why: '前受金はすでに円で受け取っているので、その金額で売上に充てる。残りの売掛金を輸出時の相場で換算し、両者の合計が売上になる。',
        calc: [
          `前受金：${usd(adv)} × ${r1}円 = ${y(adv * r1)}`,
          `売掛金：${usd(total - adv)} × ${r2}円 = ${y((total - adv) * r2)}`,
          `売上：${y(adv * r1 + (total - adv) * r2)}`,
        ],
        confusables: ['契約負債', '為替差損益'],
      }
    },
  },
])
