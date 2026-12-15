import { j, t, y } from './types'

export default t('引当金', '商業', '第1問', [
  {
    id: 'prov-bad-debt-yearend',
    title: '貸倒引当金の設定（差額補充法）',
    generate: (r) => {
      const ar = r.int(50, 200) * 10000
      const nr = r.int(20, 100) * 10000
      const rate = r.pick([1, 2, 3])
      const need = ((ar + nr) * rate) / 100
      const bal = Math.max(0, need + r.pick([-1, 1]) * r.int(1, 10) * 1000)
      const diff = need - bal
      return {
        text: `決算にあたり、売掛金残高${y(ar)}と受取手形残高${y(nr)}に対して${rate}%の貸倒引当金を差額補充法で設定する。貸倒引当金の残高は${y(bal)}である。`,
        lines:
          diff > 0
            ? j([['貸倒引当金繰入', diff]], [['貸倒引当金', diff]])
            : j([['貸倒引当金', -diff]], [['貸倒引当金戻入', -diff]]),
        hints: ['必要額を出し、今の残高との差額だけ調整する。', '残高のほうが多ければ戻入（収益）。'],
        why: '期末の債権のうち回収できない見込み分を、当期の費用として前もって計上しておく。すでに残高があるので、必要額に足りない分だけ繰り入れ、多すぎれば戻し入れる。',
        calc: [`必要額：(${y(ar)} + ${y(nr)}) × ${rate}% = ${y(need)}`, `差額：${y(need)} − ${y(bal)} = ${diff > 0 ? y(diff) : `△${y(-diff)}`}`],
        confusables: ['貸倒損失', '償却債権取立益'],
      }
    },
  },
  {
    id: 'prov-bad-debt-writeoff',
    title: '売掛金の貸倒れ',
    generate: (r) => {
      const x = r.int(5, 60) * 10000
      const bal = r.int(1, 40) * 10000
      const prior = r.int(1, 4) !== 1
      const use = prior ? Math.min(x, bal) : 0
      return {
        text: `得意先が倒産し、${prior ? '前期' : '当期'}に発生した売掛金${y(x)}が回収不能となった。貸倒引当金の残高は${y(bal)}である。`,
        lines: j([['貸倒引当金', use], ['貸倒損失', x - use]], [['売掛金', x]]),
        hints: ['貸倒引当金は「前期以前に発生した債権」の貸倒れに備えたもの。', prior ? '引当金で足りない分は貸倒損失。' : '当期に発生した債権には引当金を使わない。'],
        why: '前期末に設定した貸倒引当金は、前期末にあった債権のためのもの。前期に発生した売掛金ならまず引当金を取り崩し、足りない分を貸倒損失にする。当期に発生した売掛金の貸倒れは全額が貸倒損失。',
        calc: prior
          ? [`引当金の取崩し：${y(use)}`, `貸倒損失：${y(x)} − ${y(use)} = ${y(x - use)}`]
          : [`当期発生のため全額 ${y(x)} が貸倒損失`],
        confusables: ['貸倒引当金繰入', '償却債権取立益'],
      }
    },
  },
  {
    id: 'prov-bad-debt-recovery',
    title: '償却済み債権の回収',
    generate: (r) => {
      const x = r.int(1, 30) * 10000
      return {
        text: `前期に貸倒れとして処理した売掛金のうち${y(x)}を現金で回収した。`,
        lines: j([['現金', x]], [['償却債権取立益', x]]),
        hints: ['売掛金はすでに帳簿にない。'],
        why: '前期に貸倒れとして処理した売掛金はすでに帳簿から消えているので、売掛金を減らすことはできない。回収できた分は思いがけない収益として償却債権取立益にする。',
        calc: [`${y(x)}`],
        confusables: ['売掛金', '貸倒引当金戻入', '貸倒引当金'],
      }
    },
  },
  {
    id: 'prov-repair',
    title: '修繕引当金の取崩し（資本的支出を含む）',
    generate: (r) => {
      const total = r.int(30, 100) * 10000
      const cap = Math.round((total * r.int(2, 4)) / 10 / 10000) * 10000
      const prov = Math.round(((total - cap) * r.int(5, 9)) / 10 / 10000) * 10000
      return {
        text: `建物の定期修繕と改良を行い、代金${y(total)}を当座預金口座から支払った。このうち${y(cap)}は改良（資本的支出）であり、残りの修繕分には修繕引当金${y(prov)}が設定されている。`,
        lines: j([['建物', cap], ['修繕引当金', prov], ['修繕費', total - cap - prov]], [['当座預金', total]]),
        hints: ['改良分は建物。修繕分はまず修繕引当金を使う。', '引当金で足りない分は修繕費。'],
        why: '修繕引当金は、前期以前に「将来の修繕費」を前もって費用にしておいたもの。実際に修繕したときはまず取り崩し、足りない分を当期の修繕費にする。価値を高める改良分は資産（建物）。',
        calc: [`修繕分：${y(total)} − ${y(cap)} = ${y(total - cap)}`, `修繕費：${y(total - cap)} − ${y(prov)} = ${y(total - cap - prov)}`],
        confusables: ['修繕引当金繰入', '建設仮勘定'],
      }
    },
  },
  {
    id: 'prov-bonus',
    title: '賞与の支給（賞与引当金）',
    generate: (r) => {
      const total = r.int(100, 400) * 10000
      const prov = Math.round((total * r.int(3, 5)) / 6 / 10000) * 10000
      return {
        text: `従業員に賞与${y(total)}を普通預金口座から支給した。このうち前期末に${y(prov)}の賞与引当金を計上している。源泉所得税等は考慮しない。`,
        lines: j([['賞与引当金', prov], ['賞与', total - prov]], [['普通預金', total]]),
        hints: ['前期分はすでに引当金で費用にしてある。', '当期分だけが当期の費用（賞与）。'],
        why: '賞与のうち前期に働いた分は前期末に賞与引当金として費用計上済み。支給時は引当金を取り崩し、当期に対応する残りを賞与（費用）とする。',
        calc: [`賞与（当期分）：${y(total)} − ${y(prov)} = ${y(total - prov)}`],
        confusables: ['賞与引当金繰入', '給料'],
      }
    },
  },
  {
    id: 'prov-retirement',
    title: '退職給付引当金の繰入と支払い',
    generate: (r) => {
      const add = r.int(10, 80) * 10000
      const pay = r.int(10, 80) * 10000
      return {
        text: `決算にあたり、当期の退職給付費用${y(add)}を計上した。また、期中に退職した従業員に退職一時金${y(pay)}を普通預金口座から支払ったが、この支払いは未処理である。`,
        lines: j([['退職給付費用', add], ['退職給付引当金', pay]], [['退職給付引当金', add], ['普通預金', pay]]),
        hints: ['繰入は「退職給付費用」。', '退職金の支払いは、積み立ててきた退職給付引当金を取り崩す。'],
        why: '退職金は働いた期間に応じて毎期少しずつ費用（退職給付費用）にし、引当金として積み立てる。実際に払うときは費用にせず、積み立てた引当金を取り崩す。',
        calc: [`繰入：${y(add)}`, `取崩し：${y(pay)}`],
        confusables: ['給料', '賞与引当金'],
      }
    },
  },
  {
    id: 'prov-warranty',
    title: '商品保証引当金（洗替法）',
    generate: (r) => {
      const sales = r.int(500, 2000) * 10000
      const rate = r.pick([1, 2])
      const need = (sales * rate) / 100
      const bal = r.int(5, 30) * 10000
      return {
        text: `決算にあたり、当期の売上高${y(sales)}の${rate}%を商品保証引当金として設定する。前期に設定した商品保証引当金の残高${y(bal)}は、洗替法により全額取り崩す。`,
        lines: j([['商品保証引当金', bal], ['商品保証引当金繰入', need]], [['商品保証引当金戻入', bal], ['商品保証引当金', need]]),
        hints: ['洗替法は、前期の残高をいったん全額戻し入れ、当期の必要額を新たに繰り入れる方法。'],
        why: '前期末の引当金は前期の売上に対する保証のための見積り。保証期間が過ぎた残りは戻入（収益）とし、当期の売上に対する保証見込額を改めて費用として繰り入れる。',
        calc: [`戻入：${y(bal)}`, `繰入：${y(sales)} × ${rate}% = ${y(need)}`],
        confusables: ['修繕引当金', '貸倒引当金'],
      }
    },
  },
])
