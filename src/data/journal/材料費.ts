import { j, t, y } from './types'

const KOGYO = ['材料', '賃金・給料', '製造間接費', '仕掛品', '製品']

export default t('材料費', '工業', '第4問', [
  {
    id: 'mat-purchase',
    title: '材料の購入（付随費用）',
    generate: (r) => {
      const kg = r.int(10, 50) * 100
      const p = r.int(2, 9) * 100
      const freight = r.int(5, 50) * 1000
      return {
        text: `素材${kg.toLocaleString()}kg（@${y(p)}）を掛けで購入し、引取運賃${y(freight)}は現金で支払った。（使用する勘定：${KOGYO.join('、')}、買掛金、現金）`,
        lines: j([['材料', kg * p + freight]], [['買掛金', kg * p], ['現金', freight]]),
        hints: ['材料の取得原価 = 購入代価 + 付随費用（引取運賃など）。'],
        why: '材料を使える状態にするまでにかかった費用は、材料の取得原価に含める。引取運賃を費用にすると、材料1kgあたりの原価が正しく計算できない。',
        calc: [`購入代価：${kg.toLocaleString()}kg × ${y(p)} = ${y(kg * p)}`, `材料：${y(kg * p)} + ${y(freight)} = ${y(kg * p + freight)}`],
        confusables: ['仕入', '製造間接費', '支払手数料'],
      }
    },
  },
  {
    id: 'mat-issue',
    title: '材料の消費（予定消費単価）',
    generate: (r) => {
      const p = r.int(3, 12) * 50
      const d = r.int(10, 60) * 10
      const ind = r.int(1, 20) * 10
      return {
        text: `当月、素材を直接材料として${d}kg、間接材料として${ind}kg消費した。消費額は予定消費単価@${y(p)}で計算する。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['仕掛品', d * p], ['製造間接費', ind * p]], [['材料', (d + ind) * p]]),
        hints: ['直接材料費は製品に直接集計できる → 仕掛品。', '間接材料費はいったん製造間接費に集めて後で配賦する。'],
        why: '特定の製品のために使った直接材料費はその製品の原価として仕掛品に直接入れる。複数の製品に共通の間接材料費は製造間接費に集め、後で配賦する。',
        calc: [`直接材料費：${d}kg × ${y(p)} = ${y(d * p)}`, `間接材料費：${ind}kg × ${y(p)} = ${y(ind * p)}`],
        confusables: ['売上原価', '材料消費価格差異'],
      }
    },
  },
  {
    id: 'mat-price-variance',
    title: '材料消費価格差異',
    generate: (r) => {
      const kg = r.int(10, 60) * 10
      const p = r.int(3, 12) * 50
      const actual = kg * p + r.pick([-1, 1]) * r.int(1, 30) * 500
      const diff = actual - kg * p
      return {
        text: `当月の素材の消費量は${kg}kgで、予定消費単価@${y(p)}で消費額を計上済みである。月末に実際消費額を計算したところ${y(actual)}であった。差額を材料消費価格差異勘定に振り替える。（使用する勘定：${KOGYO.join('、')}、材料消費価格差異）`,
        lines:
          diff > 0
            ? j([['材料消費価格差異', diff]], [['材料', diff]])
            : j([['材料', -diff]], [['材料消費価格差異', -diff]]),
        hints: ['予定で出した額と実際の額のズレを、材料勘定から差異勘定へ移す。', '実際のほうが多ければ材料勘定がまだ足りない（貸方に追加）→ 差異は借方（不利）。'],
        why: '予定消費単価で計上すると、実際の消費額とのズレが材料勘定に残る。これを材料消費価格差異に移す。実際＞予定なら予定より多くかかった＝不利差異（借方差異）。',
        calc: [
          `予定消費額：${kg}kg × ${y(p)} = ${y(kg * p)}`,
          `差異：${y(kg * p)} − ${y(actual)} = ${diff > 0 ? `△${y(diff)}（不利・借方差異）` : `${y(-diff)}（有利・貸方差異）`}`,
        ],
        confusables: ['製造間接費配賦差異', '売上原価'],
      }
    },
  },
  {
    id: 'mat-shrinkage',
    title: '材料の棚卸減耗',
    generate: (r) => {
      const p = r.int(3, 12) * 50
      const book = r.int(100, 400)
      const loss = r.int(1, 10)
      return {
        text: `月末に素材の実地棚卸を行ったところ、帳簿棚卸数量${book}kgに対して実際有高は${book - loss}kgであった。減耗は正常な範囲内である。消費単価は@${y(p)}。（使用する勘定：${KOGYO.join('、')}）`,
        lines: j([['製造間接費', loss * p]], [['材料', loss * p]]),
        hints: ['正常な棚卸減耗は、製品を作るうえで避けられない原価 → 間接経費。'],
        why: '通常起こる程度の減耗は製造に伴う原価なので、特定の製品に結びつかない間接経費として製造間接費に入れる。材料はその分だけ減らす。',
        calc: [`${loss}kg × ${y(p)} = ${y(loss * p)}`],
        confusables: ['仕掛品', '売上原価'],
      }
    },
  },
])
