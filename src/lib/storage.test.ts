import { beforeEach, expect, it } from 'vitest'
import { exportJson, getData, importJson, setBackend, updateData } from './storage'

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
