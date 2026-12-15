import { expect, it } from 'vitest'
import { DEFAULT_OBSIDIAN, appTopicUrl, obsidianUrl, topicLinksMarkdown } from './obsidian'

it('Obsidian の URL を URL エンコードして作る', () => {
  const url = obsidianUrl({ ...DEFAULT_OBSIDIAN, vault: 'My Vault' }, 'リース')
  expect(url).toBe(
    'obsidian://open?vault=My%20Vault&file=' + encodeURIComponent('会計/簿記2級/リース'),
  )
})

it('論点のアプリURLはハッシュ形式で、論点名をエンコードする', () => {
  expect(appTopicUrl('https://example.github.io/boki2-app', '連結')).toBe(
    'https://example.github.io/boki2-app/#/drill?tag=%E9%80%A3%E7%B5%90',
  )
  expect(topicLinksMarkdown('https://x/app/', ['リース'])).toBe(`- [リース](https://x/app/#/drill?tag=${encodeURIComponent('リース')})`)
})

it('対応表に書いたノート名を使い、空欄なら論点名を使う', () => {
  const s = { vault: 'V', folder: '/会計/簿記2級/', noteMap: { 連結: '連結会計まとめ', リース: '  ' } }
  expect(obsidianUrl(s, '連結')).toContain(encodeURIComponent('会計/簿記2級/連結会計まとめ'))
  expect(obsidianUrl(s, 'リース')).toContain(encodeURIComponent('会計/簿記2級/リース'))
})
