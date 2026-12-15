import type { JournalTemplate } from './types'
import 固定資産 from './固定資産'
import 有価証券 from './有価証券'
import リース from './リース'
import 外貨建取引 from './外貨建取引'
import 株主資本 from './株主資本'
import 税効果 from './税効果'
import 収益認識 from './収益認識'
import 電子記録債権 from './電子記録債権'
import 手形 from './手形'
import 引当金 from './引当金'
import 研究開発費 from './研究開発費'
import 材料費 from './材料費'
import 労務費 from './労務費'
import 経費 from './経費'
import 製造間接費 from './製造間接費'
import 本社工場会計 from './本社工場会計'

export const JOURNAL_TEMPLATES: JournalTemplate[] = [
  ...固定資産, ...有価証券, ...リース, ...外貨建取引, ...株主資本, ...税効果, ...収益認識,
  ...電子記録債権, ...手形, ...引当金, ...研究開発費,
  ...材料費, ...労務費, ...経費, ...製造間接費, ...本社工場会計,
]

export const TEMPLATE_BY_ID: ReadonlyMap<string, JournalTemplate> = new Map(JOURNAL_TEMPLATES.map((t) => [t.id, t]))

/** 論点の一覧（出題順） */
export const JOURNAL_TOPICS: { topic: string; group: '商業' | '工業'; count: number }[] = []
for (const t of JOURNAL_TEMPLATES) {
  const cur = JOURNAL_TOPICS.find((x) => x.topic === t.topic)
  if (cur) cur.count++
  else JOURNAL_TOPICS.push({ topic: t.topic, group: t.group, count: 1 })
}
