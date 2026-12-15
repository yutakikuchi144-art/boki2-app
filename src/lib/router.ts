// ハッシュルーティング（例：#/drill?tag=連結）。Obsidian のノートからこの形式で直接開ける。
import { useSyncExternalStore } from 'react'

export interface Route {
  path: string
  params: URLSearchParams
}

function read(): string {
  return location.hash.replace(/^#/, '') || '/'
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  const raw = useSyncExternalStore(subscribe, read, () => '/')
  const [path, query = ''] = raw.split('?')
  return { path: path || '/', params: new URLSearchParams(query) }
}

export function href(path: string, params?: Record<string, string>): string {
  const q = params ? new URLSearchParams(params).toString() : ''
  return `#${path}${q ? `?${q}` : ''}`
}

export function navigate(path: string, params?: Record<string, string>) {
  location.hash = href(path, params)
  window.scrollTo(0, 0)
}
