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

/** ノート → アプリ：論点のドリルを開くURL（例：https://…/boki2-app/#/drill?tag=連結） */
export function appTopicUrl(appBase: string, topic: string): string {
  const base = appBase.endsWith('/') ? appBase : `${appBase}/`
  return `${base}#/drill?tag=${encodeURIComponent(topic)}`
}

/** 論点ごとの対応表をMarkdownの一覧にする（Obsidianのノートに貼る用） */
export function topicLinksMarkdown(appBase: string, topics: readonly string[]): string {
  return topics.map((t) => `- [${t}](${appTopicUrl(appBase, t)})`).join('\n')
}
