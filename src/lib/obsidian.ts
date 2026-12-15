export interface ObsidianSettings {
  vault: string
  folder: string
  /** 論点 → ノート名。未設定なら論点名をそのまま使う */
  noteMap: Record<string, string>
}

export const DEFAULT_OBSIDIAN: ObsidianSettings = { vault: '', folder: '会計/簿記2級', noteMap: {} }

export function noteNameFor(s: ObsidianSettings, topic: string): string {
  const v = s.noteMap[topic]
  return v && v.trim() ? v.trim() : topic
}

export function obsidianUrl(s: ObsidianSettings, topic: string): string {
  const folder = s.folder.replace(/^\/+|\/+$/g, '')
  const file = folder ? `${folder}/${noteNameFor(s, topic)}` : noteNameFor(s, topic)
  return `obsidian://open?vault=${encodeURIComponent(s.vault)}&file=${encodeURIComponent(file)}`
}
