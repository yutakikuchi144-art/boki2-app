import { KESSAN_TEMPLATES } from './templates'
import type { KessanTemplate } from './types'

export { KESSAN_TEMPLATES }

export const KESSAN_BY_ID: ReadonlyMap<string, KessanTemplate> = new Map(KESSAN_TEMPLATES.map((t) => [t.id, t]))

/** 決算整理の論点（出題順） */
export const KESSAN_TOPICS: { topic: string; group: '商業'; count: number }[] = []
for (const t of KESSAN_TEMPLATES) {
  const cur = KESSAN_TOPICS.find((x) => x.topic === t.topic)
  if (cur) cur.count++
  else KESSAN_TOPICS.push({ topic: t.topic, group: '商業', count: 1 })
}
