import { dateKey } from './dates'
import { exportJson, markBackedUp } from './storage'

/** クリップボードへコピー。成功したら true */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 古いブラウザや権限がないとき
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/** テキストをファイルとして保存（ダウンロード） */
export function downloadText(text: string, filename: string, type = 'text/markdown') {
  const blob = new Blob([text], { type: `${type};charset=utf-8` })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** このアプリの公開URL（ハッシュより前） */
export const appBaseUrl = () => `${location.origin}${import.meta.env.BASE_URL}`

/** 記録をJSONファイルに書き出し、書き出した日を残す */
export function downloadBackup() {
  const today = dateKey()
  downloadText(exportJson(), `boki2-record-${today}.json`, 'application/json')
  markBackedUp(today)
}
