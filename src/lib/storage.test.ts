import { beforeEach, expect, it } from 'vitest'
import { backupDue, emptyData, exportJson, getData, importJson, markBackedUp, setBackend, updateData } from './storage'

let store: string | null = null
beforeEach(() => {
  store = null
  setBackend({ load: () => store, save: (j) => (store = j) })
})

it('保存して読み直せる', () => {
  updateData((d) => ({ ...d, settings: { ...d.settings, dark: true } }))
  setBackend({ load: () => store, save: (j) => (store = j) })
  expect(getData().settings.dark).toBe(true)
})

it('書き出したJSONを読み込める', () => {
  updateData((d) => ({
    ...d,
    attempts: [{ qid: 'x', topic: 'リース', at: '', day: '2026-12-14', correct: true, seed: 1 }],
  }))
  const json = exportJson()
  updateData((d) => ({ ...d, attempts: [] }))
  expect(importJson(json).attempts).toBe(1)
  expect(getData().attempts[0].qid).toBe('x')
})

it('壊れたデータでも初期値で動く', () => {
  store = '{not json'
  setBackend({ load: () => store, save: (j) => (store = j) })
  expect(getData().attempts).toEqual([])
  expect(getData().settings.obsidian.folder).toBe('会計/簿記2級')
})

it('バックアップのおすすめ：最後の書き出しから7日以上で表示', () => {
  const d = emptyData()
  expect(backupDue(d, '2026-12-15')).toBeNull() // まだ何も解いていない
  d.attempts = [{ qid: 'x', topic: 'リース', at: '', day: '2026-12-10', correct: true, seed: 1 }]
  expect(backupDue(d, '2026-12-16')).toBeNull() // 学習開始から6日
  expect(backupDue(d, '2026-12-17')).toBe(7) // 一度も書き出していない：学習開始から7日
  d.settings.lastBackup = '2026-12-14'
  expect(backupDue(d, '2026-12-20')).toBeNull()
  expect(backupDue(d, '2026-12-21')).toBe(7)
  expect(backupDue(d, '2027-01-04')).toBe(21) // 年をまたいでも数えられる
})

it('書き出した日は記録に残り、読み込みでも壊れた値は捨てる', () => {
  markBackedUp('2026-12-15')
  expect(getData().settings.lastBackup).toBe('2026-12-15')
  importJson(JSON.stringify({ settings: { lastBackup: 'きのう' } }))
  expect(getData().settings.lastBackup).toBeNull()
})
