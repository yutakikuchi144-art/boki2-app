import CVP分析 from './CVP分析'
import type { CalcTemplate } from './types'
import 差異分析 from './差異分析'
import 総合原価計算 from './総合原価計算'
import 製造間接費配賦差異 from './製造間接費配賦差異'
import 直接原価計算 from './直接原価計算'
import 部門別配賦 from './部門別配賦'

export const CALC_TEMPLATES: CalcTemplate[] = [
  ...総合原価計算,
  ...部門別配賦,
  ...製造間接費配賦差異,
  ...差異分析,
  ...直接原価計算,
  ...CVP分析,
]

export const CALC_BY_ID: ReadonlyMap<string, CalcTemplate> = new Map(CALC_TEMPLATES.map((t) => [t.id, t]))

/** 工業簿記の計算ドリルの論点（出題順） */
export const CALC_TOPICS: { topic: string; group: '工業'; count: number }[] = []
for (const t of CALC_TEMPLATES) {
  const cur = CALC_TOPICS.find((x) => x.topic === t.topic)
  if (cur) cur.count++
  else CALC_TOPICS.push({ topic: t.topic, group: '工業', count: 1 })
}
