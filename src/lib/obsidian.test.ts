import { expect, it } from 'vitest'
import { DEFAULT_OBSIDIAN, obsidianUrl } from './obsidian'

it('Obsidian の URL を URL エンコードして作る', () => {
  const url = obsidianUrl({ ...DEFAULT_OBSIDIAN, vault: 'My Vault' }, 'リース')
  expect(url).toBe(
    'obsidian://open?vault=My%20Vault&file=' + encodeURIComponent('会計/簿記2級/リース'),
  )
})
