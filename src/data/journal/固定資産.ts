import { db200Sale, DB200_TABLE, straightLine } from '../../lib/depreciation'
import { j, t, y, type Generated } from './types'

const SALE_MONTH: Record<number, string> = { 3: '6月30日', 6: '9月30日', 9: '12月31日' }

/** 200%定率法の期中売却（テスト用に単独でも呼べる形にしてある） */
export function buildDbSale(p: { cost: number; life: number; fullYears: number; months: number; proceeds: number; acqYear: number }): Generated {
  const r = db200Sale(p.cost, p.life, p.fullYears, p.months, p.proceeds)
  const rate = DB200_TABLE[p.life].rate
  // 取得から fullYears 年たった期（4月1日始まり）の途中で売却する
  const saleDate = `×${p.acqYear + p.fullYears}年${SALE_MONTH[p.months]}`
  const gain = r.gainLoss > 0
  const lines = j(
    [
      ['備品減価償却累計額', r.accumulated],
      ['減価償却費', r.currentDep],
      ['未収入金', p.proceeds],
      ...(gain ? [] : ([['固定資産売却損', -r.gainLoss]] as [string, number][])),
    ],
    [['備品', p.cost], ...(gain ? ([['固定資産売却益', r.gainLoss]] as [string, number][]) : [])],
  )
  return {
    text:
      `×${p.acqYear}年4月1日に取得した備品（取得原価${y(p.cost)}、200%定率法、耐用年数${p.life}年、償却率${rate}、間接法で記帳）を、` +
      `${saleDate}に${y(p.proceeds)}で売却し、代金は翌月末に受け取ることとした。決算日は3月31日。当期の減価償却費は月割で計上する（円未満切捨て）。`,
    lines,
    hints: [
      'まず前期末までの減価償却累計額を1年ずつ出す（定率法は「期首の帳簿価額 × 償却率」）。',
      `当期分は「当期首の帳簿価額 × ${rate} × ${p.months}か月/12か月」。売却損益は「売却価額 − 売却時の帳簿価額」。`,
    ],
    why:
      '売却した備品は取得原価で貸方に消し、それに対応する減価償却累計額も借方で消す。当期首から売却日までの減価償却費を計上してから帳簿価額と売却価額を比べる。' +
      '代金は商品売買ではない取引の未収なので、売掛金ではなく未収入金。',
    calc: [
      ...Array.from({ length: p.fullYears }, (_, i) => {
        const before = p.cost - db200Sale(p.cost, p.life, i, 0, 0).accumulated
        return `${i + 1}年目：${y(before)} × ${rate} = ${y(Math.floor(before * rate))}`
      }),
      `前期末の累計額：${y(r.accumulated)}`,
      `当期の償却：(${y(p.cost)} − ${y(r.accumulated)}) × ${rate} × ${p.months}/12 = ${y(r.currentDep)}`,
      `売却時の帳簿価額：${y(p.cost)} − ${y(r.accumulated)} − ${y(r.currentDep)} = ${y(r.bookAtSale)}`,
      `売却${gain ? '益' : '損'}：${y(p.proceeds)} − ${y(r.bookAtSale)} = ${gain ? '' : '△'}${y(Math.abs(r.gainLoss))}`,
    ],
    confusables: ['売掛金', '固定資産売却益', '固定資産売却損', '固定資産除却損'],
  }
}

export default t('固定資産', '商業', '第1問', [
  {
    id: 'fa-db200-sale',
    title: '200%定率法の期中売却',
    generate: (r) => {
      const life = r.pick([5, 8, 10])
      const cost = life === 5 ? r.int(5, 15) * 100000 : r.int(5, 15) * 160000
      // 耐用年数5年は4年目に改定償却率へ切り替わるので、ここでは3年目までにとどめる
      const fullYears = r.int(1, life === 5 ? 2 : 3)
      const months = r.pick([3, 6, 9])
      const book = db200Sale(cost, life, fullYears, months, 0).bookAtSale
      let proceeds = Math.max(10000, Math.round(book / 10000) * 10000 + r.pick([-1, 1]) * r.int(1, 8) * 10000)
      if (proceeds === book) proceeds += 10000
      return buildDbSale({ cost, life, fullYears, months, proceeds, acqYear: 1 })
    },
  },
  {
    id: 'fa-trade-in-start',
    title: '車両の買換え（期首）',
    generate: (r) => {
      const life = r.pick([5, 6])
      const cost = r.int(10, 30) * life * 20000
      const used = r.int(2, life - 1)
      const acc = (cost / life) * used
      const book = cost - acc
      const tradeIn = Math.max(10000, Math.round(book / 10000) * 10000 + r.pick([-1, 1]) * r.int(1, 6) * 10000)
      const newPrice = Math.ceil(tradeIn / 100000) * 100000 + r.int(10, 30) * 100000
      const gl = tradeIn - book
      return {
        text:
          `期首に、これまで使用してきた車両（取得原価${y(cost)}、減価償却累計額${y(acc)}、間接法で記帳）を${y(tradeIn)}で下取りに出し、` +
          `新しい車両${y(newPrice)}を購入した。下取価額を差し引いた残額は翌月末に支払うこととした。`,
        lines: j(
          [
            ['車両運搬具', newPrice],
            ['車両運搬具減価償却累計額', acc],
            ...(gl < 0 ? ([['固定資産売却損', -gl]] as [string, number][]) : []),
          ],
          [['車両運搬具', cost], ['未払金', newPrice - tradeIn], ...(gl > 0 ? ([['固定資産売却益', gl]] as [string, number][]) : [])],
        ),
        hints: ['「旧車両の売却」と「新車両の購入」の2つの取引を1つにまとめると考える。', '下取価額が旧車両の売却価額。帳簿価額と比べて損益を出す。'],
        why:
          '買換えは、旧車両を下取価額で売却し、その代金を新車両の代金の一部に充てた取引。旧車両の取得原価と累計額を消し、新車両は購入価額で計上する。残額は商品以外の購入代金の未払いなので未払金。',
        calc: [
          `旧車両の帳簿価額：${y(cost)} − ${y(acc)} = ${y(book)}`,
          `売却${gl > 0 ? '益' : '損'}：${y(tradeIn)} − ${y(book)} = ${gl > 0 ? '' : '△'}${y(Math.abs(gl))}`,
          `未払金：${y(newPrice)} − ${y(tradeIn)} = ${y(newPrice - tradeIn)}`,
        ],
        confusables: ['買掛金', '固定資産売却益', '固定資産売却損'],
      }
    },
  },
  {
    id: 'fa-trade-in-mid',
    title: '車両の買換え（期中・定額法）',
    generate: (r) => {
      const life = 6
      const cost = r.int(10, 30) * 72000
      const fullYears = r.int(2, 4)
      const months = r.pick([3, 6, 9])
      const acc = (cost / life) * fullYears
      const dep = straightLine(cost, life, months)
      const book = cost - acc - dep
      const tradeIn = Math.max(10000, Math.round(book / 10000) * 10000 + r.pick([-1, 1]) * r.int(1, 5) * 10000)
      const newPrice = Math.ceil(tradeIn / 100000) * 100000 + r.int(10, 30) * 100000
      const gl = tradeIn - book
      return {
        text:
          `決算日（3月31日）から${months}か月が経過した${SALE_MONTH[months]}に、車両（取得原価${y(cost)}、期首の減価償却累計額${y(acc)}、` +
          `定額法・耐用年数${life}年・残存価額ゼロ、間接法）を${y(tradeIn)}で下取りに出し、新車両${y(newPrice)}を購入した。残額は月末に支払う。当期の減価償却費は月割計上する。`,
        lines: j(
          [
            ['車両運搬具', newPrice],
            ['車両運搬具減価償却累計額', acc],
            ['減価償却費', dep],
            ...(gl < 0 ? ([['固定資産売却損', -gl]] as [string, number][]) : []),
          ],
          [['車両運搬具', cost], ['未払金', newPrice - tradeIn], ...(gl > 0 ? ([['固定資産売却益', gl]] as [string, number][]) : [])],
        ),
        hints: ['期中の買換えなので、まず当期首から買換え日までの減価償却費を計上する。', `当期の償却費 = ${y(cost)} ÷ ${life}年 × ${months}/12`],
        why: '期中に手放す固定資産は、手放す日までの使用分を当期の費用として計上してから帳簿価額を出す。あとは期首の買換えと同じ。',
        calc: [
          `当期の減価償却費：${y(cost)} ÷ ${life} × ${months}/12 = ${y(dep)}`,
          `帳簿価額：${y(cost)} − ${y(acc)} − ${y(dep)} = ${y(book)}`,
          `売却${gl > 0 ? '益' : '損'}：${y(tradeIn)} − ${y(book)} = ${gl > 0 ? '' : '△'}${y(Math.abs(gl))}`,
          `未払金：${y(newPrice)} − ${y(tradeIn)} = ${y(newPrice - tradeIn)}`,
        ],
        confusables: ['買掛金', '固定資産売却益', '固定資産売却損'],
      }
    },
  },
  {
    id: 'fa-retire-start',
    title: '備品の除却（期首）',
    generate: (r) => {
      const cost = r.int(4, 12) * 100000
      const acc = Math.round((cost * r.int(5, 8)) / 10 / 1000) * 1000
      const val = r.int(1, 5) * 10000
      const loss = cost - acc - val
      return {
        text: `期首に、不要になった備品（取得原価${y(cost)}、減価償却累計額${y(acc)}、間接法）を除却した。この備品の処分価値は${y(val)}と見積もられた。`,
        lines: j([['備品減価償却累計額', acc], ['貯蔵品', val], ['固定資産除却損', loss]], [['備品', cost]]),
        hints: ['除却は売却ではない。処分価値（売れそうな金額）は、売れるまで資産として残す。', '処分価値は「貯蔵品」で計上する。'],
        why: '除却は使用をやめて帳簿から外すこと。まだ売っていないので現金等は入らず、見積もった処分価値を貯蔵品として資産に残す。帳簿価額との差は除却損（売却損ではない）。',
        calc: [`帳簿価額：${y(cost)} − ${y(acc)} = ${y(cost - acc)}`, `除却損：${y(cost - acc)} − ${y(val)} = ${y(loss)}`],
        confusables: ['固定資産売却損', '未収入金', '仕入'],
      }
    },
  },
  {
    id: 'fa-retire-mid',
    title: '備品の除却（期中・定額法）',
    generate: (r) => {
      const life = r.pick([5, 8])
      const cost = r.int(4, 12) * life * 12000
      const fy = r.int(2, life - 2)
      const months = r.pick([3, 6, 9])
      const acc = (cost / life) * fy
      const dep = straightLine(cost, life, months)
      const val = r.int(1, 3) * 10000
      const loss = cost - acc - dep - val
      return {
        text:
          `${SALE_MONTH[months]}（会計期間は4月1日〜3月31日）に、備品（取得原価${y(cost)}、期首の減価償却累計額${y(acc)}、定額法・耐用年数${life}年・残存価額ゼロ、間接法）を除却した。` +
          `処分価値は${y(val)}と見積もられた。当期の減価償却費は月割計上する。`,
        lines: j([['備品減価償却累計額', acc], ['減価償却費', dep], ['貯蔵品', val], ['固定資産除却損', loss]], [['備品', cost]]),
        hints: ['期中の除却なので、まず当期の減価償却費（月割）を計上する。', '処分価値は貯蔵品、残りが除却損。'],
        why: '期中に除却する場合も、除却日までの使用分は当期の費用。その後の帳簿価額のうち、処分価値は貯蔵品として残し、残りを除却損とする。',
        calc: [
          `当期の減価償却費：${y(cost)} ÷ ${life} × ${months}/12 = ${y(dep)}`,
          `除却時の帳簿価額：${y(cost)} − ${y(acc)} − ${y(dep)} = ${y(cost - acc - dep)}`,
          `除却損：${y(cost - acc - dep)} − ${y(val)} = ${y(loss)}`,
        ],
        confusables: ['固定資産売却損', '未収入金'],
      }
    },
  },
  {
    id: 'fa-compression',
    title: '圧縮記帳（取得時・直接減額方式）',
    generate: (r) => {
      const price = r.int(10, 40) * 100000
      const grant = Math.round((price * r.int(2, 5)) / 10 / 10000) * 10000
      return {
        text:
          `先に国庫補助金${y(grant)}を受け取り、適切に処理している。本日、この補助金を使って機械装置${y(price)}を購入し、代金は普通預金口座から支払った。` +
          `この機械装置について、補助金相当額の圧縮記帳（直接減額方式）を行う。`,
        lines: j([['機械装置', price], ['固定資産圧縮損', grant]], [['普通預金', price], ['機械装置', grant]]),
        hints: ['購入の仕訳と、圧縮の仕訳の2つを書く。', '圧縮は「機械装置の帳簿価額を補助金の分だけ減らす」処理。相手科目は費用。'],
        why:
          '補助金を受け取った時点で受贈益（収益）が出ている。そのまま課税されると補助金の効果が薄れるため、同額の圧縮損（費用）を計上して利益を相殺し、その分だけ機械装置の取得原価を直接減らす。',
        calc: [`購入：機械装置 ${y(price)}`, `圧縮：${y(grant)} だけ機械装置を減らす → 帳簿価額 ${y(price - grant)}`],
        confusables: ['国庫補助金受贈益', '固定資産除却損', '当座預金'],
      }
    },
  },
  {
    id: 'fa-compression-dep',
    title: '圧縮記帳後の減価償却',
    generate: (r) => {
      const life = r.pick([5, 8, 10])
      const net = r.int(5, 20) * life * 12000
      const grant = r.int(2, 8) * 100000
      const price = net + grant
      const months = r.int(3, 11)
      const dep = straightLine(net, life, months)
      return {
        text:
          `当期の${((15 - months) % 12) + 1}月1日に取得した機械装置（取得原価${y(price)}）について、国庫補助金${y(grant)}の圧縮記帳（直接減額方式）を行っている。` +
          `決算（3月31日）にあたり、定額法・耐用年数${life}年・残存価額ゼロ・間接法で減価償却を行う（月割計算、使用期間${months}か月）。`,
        lines: j([['減価償却費', dep]], [['機械装置減価償却累計額', dep]]),
        hints: ['直接減額方式では、圧縮した後の金額が新しい取得原価になる。', `(${y(price)} − ${y(grant)}) ÷ ${life}年 × ${months}/12`],
        why: '直接減額方式では、機械装置の帳簿上の取得原価そのものが「取得原価 − 補助金」に減っている。減価償却はこの圧縮後の金額をもとに行う。',
        calc: [`圧縮後の取得原価：${y(price)} − ${y(grant)} = ${y(net)}`, `減価償却費：${y(net)} ÷ ${life} × ${months}/12 = ${y(dep)}`],
        confusables: ['固定資産圧縮損', '機械装置'],
      }
    },
  },
  {
    id: 'fa-construction',
    title: '建設仮勘定から建物へ',
    generate: (r) => {
      const total = r.int(30, 90) * 100000
      const paid = Math.round((total * r.int(3, 7)) / 10 / 100000) * 100000
      return {
        text: `建設を依頼していた店舗が完成し、引渡しを受けた。請負代金${y(total)}のうち${y(paid)}は着手時に支払っており、残額は小切手を振り出して支払った。`,
        lines: j([['建物', total]], [['建設仮勘定', paid], ['当座預金', total - paid]]),
        hints: ['完成前に払った分は「建設仮勘定」に入っている。', '引渡しを受けたら建設仮勘定から建物に振り替える。'],
        why: '建設中の支払いは、まだ使える資産になっていないので建設仮勘定（資産）で一時的に記録する。完成・引渡しで使えるようになった時点で、総額を建物に振り替える。',
        calc: [`建物：請負代金総額 ${y(total)}`, `残額（当座預金）：${y(total)} − ${y(paid)} = ${y(total - paid)}`],
        confusables: ['前払金', '未払金', '修繕費'],
      }
    },
  },
  {
    id: 'fa-capital-repair',
    title: '改良（資本的支出）と修繕（収益的支出）',
    generate: (r) => {
      const total = r.int(10, 50) * 100000
      const cap = Math.round((total * r.int(4, 8)) / 10 / 10000) * 10000
      return {
        text: `建物の改修工事を行い、代金${y(total)}は月末に支払うこととした。このうち${y(cap)}は建物の耐用年数を延長させる改良であり、残りは定期的な修繕である。`,
        lines: j([['建物', cap], ['修繕費', total - cap]], [['未払金', total]]),
        hints: ['価値を高める・寿命を延ばす支出は資産（資本的支出）。', '元の状態を保つための支出は費用（収益的支出）。'],
        why: '改良は建物の価値や耐用年数を増やすので、建物の取得原価に加える。修繕は原状回復のための支出なので当期の費用。代金は商品以外の未払いなので未払金。',
        calc: [`資本的支出（建物）：${y(cap)}`, `収益的支出（修繕費）：${y(total)} − ${y(cap)} = ${y(total - cap)}`],
        confusables: ['修繕引当金', '買掛金', '建設仮勘定'],
      }
    },
  },
  {
    id: 'fa-software',
    title: 'ソフトウェアの完成と償却',
    generate: (r) => {
      const total = r.int(10, 40) * 60000
      const paid = Math.round((total * r.int(3, 7)) / 10 / 10000) * 10000
      return {
        text: `社内利用目的で外部に開発を依頼していたソフトウェアが完成し、使用を開始した。契約額${y(total)}のうち${y(paid)}は前払いしており（ソフトウェア仮勘定で処理済み）、残額は翌月末に支払う。`,
        lines: j([['ソフトウェア', total]], [['ソフトウェア仮勘定', paid], ['未払金', total - paid]]),
        hints: ['完成前の支払いは「ソフトウェア仮勘定」。', '完成・使用開始でソフトウェア（無形固定資産）に振り替える。'],
        why: '社内利用のソフトウェアは無形固定資産。完成前の支払いは建設仮勘定と同じ考え方でソフトウェア仮勘定に入れておき、使用開始時に総額をソフトウェアへ振り替える。',
        calc: [`ソフトウェア：${y(total)}`, `未払金：${y(total)} − ${y(paid)} = ${y(total - paid)}`],
        confusables: ['建設仮勘定', '前払金', '研究開発費'],
      }
    },
  },
  {
    id: 'fa-software-amort',
    title: 'ソフトウェアの償却（決算）',
    generate: (r) => {
      const months = r.int(2, 11)
      const cost = r.int(4, 20) * 60000
      const amt = straightLine(cost, 5, months)
      const startMonth = ((3 + 12 - months) % 12) + 1
      return {
        text: `当期の${startMonth}月1日に使用を開始した社内利用目的のソフトウェア（取得原価${y(cost)}）について、決算（3月31日）にあたり、利用可能期間5年の定額法で償却する（月割計算）。`,
        lines: j([['ソフトウェア償却', amt]], [['ソフトウェア', amt]]),
        hints: ['無形固定資産は「直接法」で償却する（累計額の勘定を使わない）。', `${y(cost)} ÷ 60か月 × ${months}か月`],
        why: 'ソフトウェアなどの無形固定資産は、減価償却累計額を使わず、資産の金額を直接減らす（直接法）。費用の科目は「ソフトウェア償却」。',
        calc: [`使用期間：${startMonth}月〜3月で${months}か月`, `償却額：${y(cost)} × ${months}/60 = ${y(amt)}`],
        confusables: ['減価償却費', '備品減価償却累計額'],
      }
    },
  },
  {
    id: 'fa-installment',
    title: '割賦購入（営業外支払手形）',
    generate: (r) => {
      const cash = r.int(6, 24) * 100000
      const n = r.pick([4, 5, 6, 10])
      const interest = n * r.int(2, 6) * 1000
      const each = (cash + interest) / n
      return {
        text:
          `備品（現金正価${y(cash)}）を割賦で購入し、代金として毎月末に支払期日が到来する額面${y(each)}の約束手形${n}枚を振り出した。` +
          `なお、利息相当額は資産として計上する。`,
        lines: j([['備品', cash], ['前払利息', interest]], [['営業外支払手形', cash + interest]]),
        hints: ['商品以外を買って手形を振り出すときは「営業外支払手形」。', '手形の総額と現金正価の差が利息相当額。'],
        why: '支払手形は本業の仕入代金に使う科目。備品のような商品以外の購入では営業外支払手形を使う。割賦の利息分は備品の取得原価に含めず、指示に従い前払利息（資産）として計上し、時の経過に応じて支払利息に振り替える。',
        calc: [`手形の総額：${y(each)} × ${n}枚 = ${y(cash + interest)}`, `利息相当額：${y(cash + interest)} − ${y(cash)} = ${y(interest)}`],
        confusables: ['支払手形', '未払金', '支払利息'],
      }
    },
  },
])
