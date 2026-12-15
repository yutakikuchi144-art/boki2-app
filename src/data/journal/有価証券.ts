import { j, t, y } from './types'

// 利率0.73%・額面100万円なら1日20円になるよう、利率と額面を選んで端数を出さない
const RATES = [
  { label: '0.73%', perMillionPerDay: 20 },
  { label: '1.46%', perMillionPerDay: 40 },
  { label: '1.095%', perMillionPerDay: 30 },
]

export default t('有価証券', '商業', '第1問', [
  {
    id: 'sec-bond-buy-accrued',
    title: '売買目的の社債購入（端数利息）',
    generate: (r) => {
      const face = r.int(1, 5) * 1000000
      const price = r.pick([97.5, 98, 98.5, 99, 99.2, 101, 101.5])
      const rate = r.pick(RATES)
      const days = r.int(30, 150)
      const fee = r.int(1, 9) * 1000
      const cost = Math.round((face * price) / 100) + fee
      const interest = (face / 1000000) * rate.perMillionPerDay * days
      return {
        text:
          `売買目的で、A社社債（額面総額${y(face)}、年利率${rate.label}、利払日は3月末・9月末）を額面100円につき${price}円で購入し、` +
          `売買手数料${y(fee)}と前回の利払日の翌日から購入日までの端数利息（${days}日分、1年は365日で日割計算）とあわせて小切手を振り出して支払った。`,
        lines: j([['売買目的有価証券', cost], ['有価証券利息', interest]], [['当座預金', cost + interest]]),
        hints: ['手数料は取得原価に含める。', '端数利息は、次の利払日に全額受け取る利息のうち前の持ち主の分を立て替えたもの。有価証券利息のマイナスとして借方に書く。'],
        why:
          '次の利払日には半年分の利息をまるごと受け取るが、そのうち購入日までの分は前の持ち主のもの。購入時に立て替えて払った端数利息を有価証券利息の借方に計上しておけば、利払日に受け取った利息と相殺されて、自分が持っていた期間の利息だけが残る。',
        calc: [
          `取得原価：${y(face)} × ${price}/100 + ${y(fee)} = ${y(cost)}`,
          `端数利息：${y(face)} × ${rate.label} × ${days}/365 = ${y(interest)}`,
          `支払総額：${y(cost)} + ${y(interest)} = ${y(cost + interest)}`,
        ],
        confusables: ['満期保有目的債券', '支払利息', '受取利息'],
      }
    },
  },
  {
    id: 'sec-bond-sell-accrued',
    title: '売買目的の社債売却（端数利息）',
    generate: (r) => {
      const face = r.int(1, 5) * 1000000
      const bookPrice = r.pick([97, 98, 98.5, 99])
      let sellPrice = r.pick([97.5, 98.2, 98.8, 99.4, 99.6, 100.2])
      if (sellPrice === bookPrice) sellPrice = Math.round((sellPrice + 0.5) * 10) / 10
      const rate = r.pick(RATES)
      const days = r.int(30, 150)
      const book = Math.round((face * bookPrice) / 100)
      const proceeds = Math.round((face * sellPrice) / 100)
      const interest = (face / 1000000) * rate.perMillionPerDay * days
      const gl = proceeds - book
      return {
        text:
          `売買目的で保有するB社社債（額面総額${y(face)}、帳簿価額は額面100円につき${bookPrice}円、年利率${rate.label}）を、額面100円につき${sellPrice}円で売却し、` +
          `前回の利払日の翌日から売却日までの端数利息（${days}日分、1年365日の日割）とともに代金を当座預金口座に受け取った。`,
        lines: j(
          [['当座預金', proceeds + interest], ...(gl < 0 ? ([['有価証券売却損', -gl]] as [string, number][]) : [])],
          [['売買目的有価証券', book], ['有価証券利息', interest], ...(gl > 0 ? ([['有価証券売却益', gl]] as [string, number][]) : [])],
        ),
        hints: ['売却損益は「売却価額 − 帳簿価額」。端数利息は含めない。', '端数利息は、次の利払日までの分を買い手から受け取るもの。自分の受取利息になる。'],
        why: '売却日までの利息は自分のものだが、利払日前に手放すので買い手から受け取る。これは有価証券利息（収益）。売却損益は債券そのものの値段の差だけで計算する。',
        calc: [
          `帳簿価額：${y(face)} × ${bookPrice}/100 = ${y(book)}`,
          `売却価額：${y(face)} × ${sellPrice}/100 = ${y(proceeds)}`,
          `売却${gl > 0 ? '益' : '損'}：${y(proceeds)} − ${y(book)} = ${gl > 0 ? '' : '△'}${y(Math.abs(gl))}`,
          `端数利息：${y(face)} × ${rate.label} × ${days}/365 = ${y(interest)}`,
        ],
        confusables: ['受取利息', '満期保有目的債券'],
      }
    },
  },
  {
    id: 'sec-stock-avg',
    title: '株式の売却（平均原価法）',
    generate: (r) => {
      const n = r.int(1, 5) * 100
      const p1 = r.int(30, 60) * 100
      const p2 = p1 + r.pick([-1, 1]) * r.int(1, 10) * 200
      const avg = (p1 + p2) / 2
      const sellN = r.int(1, 2 * (n / 100) - 1) * 100
      let sellP = avg + r.pick([-1, 1]) * r.int(1, 15) * 100
      if (sellP <= 0) sellP = avg + 500
      const book = avg * sellN
      const proceeds = sellP * sellN
      const gl = proceeds - book
      return {
        text:
          `売買目的でC社株式を、1回目に1株${y(p1)}で${n}株、2回目に1株${y(p2)}で${n}株購入している。` +
          `このうち${sellN}株を1株${y(sellP)}で売却し、代金は後日受け取ることとした。払出単価は平均原価法で計算する。`,
        lines: j(
          [['未収入金', proceeds], ...(gl < 0 ? ([['有価証券売却損', -gl]] as [string, number][]) : [])],
          [['売買目的有価証券', book], ...(gl > 0 ? ([['有価証券売却益', gl]] as [string, number][]) : [])],
        ),
        hints: ['まず1株あたりの平均単価を出す。', '売却代金の後日受取は、商品ではないので未収入金。'],
        why: '同じ銘柄を何回かに分けて買ったときは、平均単価で帳簿価額を出す。有価証券の売却代金の未収は本業の売上ではないので売掛金ではなく未収入金。',
        calc: [
          `平均単価：(${y(p1)} × ${n} + ${y(p2)} × ${n}) ÷ ${2 * n}株 = ${y(avg)}`,
          `売却分の帳簿価額：${y(avg)} × ${sellN}株 = ${y(book)}`,
          `売却${gl > 0 ? '益' : '損'}：${y(proceeds)} − ${y(book)} = ${gl > 0 ? '' : '△'}${y(Math.abs(gl))}`,
        ],
        confusables: ['売掛金', '有価証券評価損'],
      }
    },
  },
  {
    id: 'sec-trading-valuation',
    title: '売買目的有価証券の期末評価',
    generate: (r) => {
      const book = r.int(10, 60) * 10000
      const diff = r.pick([-1, 1]) * r.int(1, 15) * 2000
      const fair = book + diff
      return {
        text: `決算にあたり、売買目的で保有するD社株式（帳簿価額${y(book)}）を時価${y(fair)}に評価替えする（切放法）。`,
        lines:
          diff > 0
            ? j([['売買目的有価証券', diff]], [['有価証券評価益', diff]])
            : j([['有価証券評価損', -diff]], [['売買目的有価証券', -diff]]),
        hints: ['売買目的有価証券は時価で評価し、差額は当期の損益にする。'],
        why: '売買目的有価証券は値上がり益を得るために持っているので、期末の時価がそのまま価値。時価との差額は当期の損益（評価益または評価損）。',
        calc: [`評価差額：${y(fair)} − ${y(book)} = ${diff > 0 ? '' : '△'}${y(Math.abs(diff))}`],
        confusables: ['その他有価証券評価差額金', '有価証券売却益'],
      }
    },
  },
  {
    id: 'sec-htm-amortized',
    title: '満期保有目的債券（償却原価法）',
    generate: (r) => {
      const years = r.pick([4, 5])
      // 差額が1万円単位になる額面にして、月割の端数を出さない
      const face = r.int(1, 3) * 2000000
      const price = r.pick([97, 97.5, 98, 98.5, 99])
      const cost = Math.round((face * price) / 100)
      const months = r.pick([6, 9, 12])
      const total = years * 12
      const amort = ((face - cost) * months) / total
      const startMonth = months === 12 ? 4 : months === 9 ? 7 : 10
      return {
        text:
          `当期の${startMonth}月1日に、満期保有目的でE社社債（額面総額${y(face)}、償還期間${years}年）を額面100円につき${price}円で取得している。` +
          `取得価額と額面金額の差は金利の調整と認められるため、決算（3月31日）にあたり償却原価法（定額法）を適用する。`,
        lines: j([['満期保有目的債券', amort]], [['有価証券利息', amort]]),
        hints: ['額面との差額を、取得日から満期日までの期間で均等に配分する。', `当期に配分するのは ${months}か月分。`],
        why: '額面より安く買った差額は、満期までに受け取る利息の上乗せと考えられる。そこで差額を期間に応じて少しずつ債券の帳簿価額に加え、同額を有価証券利息（収益）とする。',
        calc: [
          `差額：${y(face)} − ${y(cost)} = ${y(face - cost)}`,
          `当期分：${y(face - cost)} × ${months}/${total}か月 = ${y(amort)}`,
        ],
        confusables: ['受取利息', '売買目的有価証券', 'その他有価証券'],
      }
    },
  },
  {
    id: 'sec-afs-valuation',
    title: 'その他有価証券の期末評価（全部純資産直入法）',
    generate: (r) => {
      const book = r.int(20, 80) * 10000
      const diff = r.pick([-1, 1]) * r.int(1, 20) * 5000
      return {
        text: `決算にあたり、その他有価証券として保有するF社株式（取得原価${y(book)}）を時価${y(book + diff)}に評価替えする。全部純資産直入法による。税効果会計は考慮しない。`,
        lines:
          diff > 0
            ? j([['その他有価証券', diff]], [['その他有価証券評価差額金', diff]])
            : j([['その他有価証券評価差額金', -diff]], [['その他有価証券', -diff]]),
        hints: ['その他有価証券の評価差額は損益にしない。', '純資産の「その他有価証券評価差額金」を使う。'],
        why: 'その他有価証券はすぐに売るつもりがないので、時価の変動を当期の損益に入れると利益がぶれてしまう。そこで評価差額は損益計算書を通さず、純資産に直接計上する（翌期首には振り戻す）。',
        calc: [`評価差額：${y(book + diff)} − ${y(book)} = ${diff > 0 ? '' : '△'}${y(Math.abs(diff))}`],
        confusables: ['有価証券評価益', '有価証券評価損', '繰延税金負債'],
      }
    },
  },
  {
    id: 'sec-subsidiary',
    title: '子会社株式の取得',
    generate: (r) => {
      const shares = r.int(6, 9) * 1000
      const price = r.int(5, 20) * 100
      const fee = r.int(1, 9) * 10000
      return {
        text: `G社（発行済株式総数10,000株）の株式${shares.toLocaleString()}株を1株${y(price)}で取得して支配を獲得した。購入手数料${y(fee)}とともに代金は普通預金口座から支払った。`,
        lines: j([['子会社株式', shares * price + fee]], [['普通預金', shares * price + fee]]),
        hints: ['議決権の過半数を持つと子会社。', '手数料は取得原価に含める。'],
        why: '発行済株式の過半数を取得して支配した会社の株式は、売買目的でも満期保有でもなく「子会社株式」。取得原価には付随費用（手数料）を含める。',
        calc: [`${y(price)} × ${shares.toLocaleString()}株 + ${y(fee)} = ${y(shares * price + fee)}`],
        confusables: ['売買目的有価証券', 'その他有価証券', '支払手数料'],
      }
    },
  },
])
