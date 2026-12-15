import { j, t, y } from './types'

export default t('手形', '商業', '第1問', [
  {
    id: 'note-endorse',
    title: '手形の裏書譲渡',
    generate: (r) => {
      const price = r.int(20, 90) * 10000
      const note = Math.round((price * r.int(4, 9)) / 10 / 10000) * 10000
      return {
        text: `商品${y(price)}を仕入れ、代金のうち${y(note)}は得意先から受け取っていた約束手形を裏書譲渡し、残額は掛けとした。`,
        lines: j([['仕入', price]], [['受取手形', note], ['買掛金', price - note]]),
        hints: ['裏書譲渡は、持っている手形を他人への支払いに使うこと。', '受取手形（資産）が減る。支払手形ではない。'],
        why: '自分が振り出した手形ではないので支払手形は増えない。持っていた手形の債権を相手に渡すので受取手形が減る。',
        calc: [`買掛金：${y(price)} − ${y(note)} = ${y(price - note)}`],
        confusables: ['支払手形', '電子記録債権'],
      }
    },
  },
  {
    id: 'note-discount',
    title: '手形の割引',
    generate: (r) => {
      const face = r.int(2, 10) * 100000
      const days = r.int(20, 90)
      // 年利3.65%なら額面10万円あたり1日10円
      const fee = (face / 100000) * 10 * days
      return {
        text: `得意先から受け取っていた約束手形${y(face)}を銀行で割り引き、割引日から満期日までの${days}日分の割引料（年利率3.65%、1年365日の日割）を差し引かれた残額を当座預金とした。`,
        lines: j([['当座預金', face - fee], ['手形売却損', fee]], [['受取手形', face]]),
        hints: ['割引料 = 額面 × 年利率 × 日数/365。', '割引料は「手形売却損」。支払利息ではない。'],
        why: '手形の割引は、満期前の手形を銀行に売って現金化すること。差し引かれた割引料は売却による損失として手形売却損にする。',
        calc: [`割引料：${y(face)} × 3.65% × ${days}/365 = ${y(fee)}`, `入金額：${y(face)} − ${y(fee)} = ${y(face - fee)}`],
        confusables: ['支払利息', '電子記録債権売却損', '支払手数料'],
      }
    },
  },
  {
    id: 'note-non-trade',
    title: '営業外受取手形（土地の売却）',
    generate: (r) => {
      const book = r.int(20, 80) * 100000
      const sale = book + r.pick([-1, 1]) * r.int(1, 10) * 100000
      const gl = sale - book
      return {
        text: `所有する土地（帳簿価額${y(book)}）を${y(sale)}で売却し、代金は買主振出しの約束手形で受け取った。`,
        lines: j(
          [['営業外受取手形', sale], ...(gl < 0 ? ([['固定資産売却損', -gl]] as [string, number][]) : [])],
          [['土地', book], ...(gl > 0 ? ([['固定資産売却益', gl]] as [string, number][]) : [])],
        ),
        hints: ['商品以外の売却代金として受け取った手形は「営業外受取手形」。'],
        why: '受取手形は本業（商品の販売）の代金に使う科目。土地のような商品以外の売却で受け取った手形は、営業外受取手形として区別する。',
        calc: [`売却${gl > 0 ? '益' : '損'}：${y(sale)} − ${y(book)} = ${gl > 0 ? '' : '△'}${y(Math.abs(gl))}`],
        confusables: ['受取手形', '未収入金'],
      }
    },
  },
  {
    id: 'note-dishonor',
    title: '手形の不渡り',
    generate: (r) => {
      const face = r.int(10, 90) * 10000
      const cost = r.int(1, 10) * 500
      return {
        text: `得意先から受け取っていた約束手形${y(face)}が不渡りとなり、支払人に対して償還請求を行った。償還請求の費用${y(cost)}は現金で支払った。`,
        lines: j([['不渡手形', face + cost]], [['受取手形', face], ['現金', cost]]),
        hints: ['不渡りになった手形は、普通の手形と区別して「不渡手形」にする。', '請求の費用も相手に請求できるので不渡手形に含める。'],
        why: '不渡りになった手形は回収が不確実になるため、普通の受取手形から不渡手形に移して区別する。償還請求にかかった費用も相手に請求できるので、費用ではなく不渡手形に含める。',
        calc: [`不渡手形：${y(face)} + ${y(cost)} = ${y(face + cost)}`],
        confusables: ['貸倒損失', '支払手数料', '未収入金'],
      }
    },
  },
  {
    id: 'note-renewal',
    title: '手形の更改（支払う側）',
    generate: (r) => {
      const face = r.int(10, 90) * 10000
      const interest = r.int(1, 20) * 500
      return {
        text: `以前に振り出した約束手形${y(face)}について、資金繰りのため支払期日の延期を仕入先に申し入れて了承を得た。延期分の利息${y(interest)}を加えた新しい約束手形を振り出し、旧手形と交換した。`,
        lines: j([['支払手形', face], ['支払利息', interest]], [['支払手形', face + interest]]),
        hints: ['旧手形を消して、新手形を振り出す。', '利息を新手形に含める場合、新手形の額面は旧手形＋利息。'],
        why: '手形の更改は、古い手形を新しい手形に取り替えること。旧手形の支払義務を消し、利息を含めた新手形の支払義務を計上する。利息は費用（支払利息）。',
        calc: [`新手形：${y(face)} + ${y(interest)} = ${y(face + interest)}`],
        confusables: ['営業外支払手形', '受取手形'],
      }
    },
  },
])
