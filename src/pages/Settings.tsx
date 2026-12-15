import { useRef, useState } from 'react'
import { exportJson, importJson, updateData, useAppData } from '../lib/storage'

export function Settings() {
  const data = useAppData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const ob = data.settings.obsidian

  const setOb = (patch: Partial<typeof ob>) =>
    updateData((d) => ({ ...d, settings: { ...d.settings, obsidian: { ...d.settings.obsidian, ...patch } } }))

  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `boki2-record-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setMsg('記録を書き出しました。もう一方の端末の「記録を読み込む」で取り込めます。')
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const n = importJson(await f.text())
      setMsg(`読み込みました（解答 ${n.attempts}件、復習待ち ${n.review}件）。`)
    } catch {
      setMsg('読み込めませんでした。このアプリで書き出したJSONファイルを選んでください。')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="stack">
      <h1 className="page-title">設定</h1>

      <div className="card">
        <div className="row">
          <div>
            <b>ダークモード</b>
          </div>
          <span className="spacer" />
          <button
            className="switch"
            role="switch"
            aria-checked={data.settings.dark}
            aria-label="ダークモード"
            onClick={() => updateData((d) => ({ ...d, settings: { ...d.settings, dark: !d.settings.dark } }))}
          />
        </div>
      </div>

      <div className="card stack">
        <h2>Obsidian連携</h2>
        <label className="field">
          <span className="sub small">保管庫（Vault）の名前</span>
          <input className="text-input" value={ob.vault} placeholder="例：MyVault" onChange={(e) => setOb({ vault: e.target.value })} />
        </label>
        <label className="field">
          <span className="sub small">フォルダ</span>
          <input className="text-input" value={ob.folder} onChange={(e) => setOb({ folder: e.target.value })} />
        </label>
        <div className="sub small">解説の「Obsidianでノートを開く」は「フォルダ/論点名」のノートを開きます。論点ごとのファイル名の対応表などは第4段階で追加します。</div>
      </div>

      <div className="card stack">
        <h2>記録の書き出し／読み込み</h2>
        <div className="sub small">PCとスマホで記録を移すときに使います。読み込むと、この端末の記録は置き換わります。</div>
        <div className="grid2">
          <button className="btn" onClick={download}>
            記録を書き出す
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            記録を読み込む
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        {msg && <div className="notice">{msg}</div>}
      </div>

      <div className="sub small" style={{ textAlign: 'center' }}>
        出題範囲：2026年度まで適用の出題区分表に準拠
      </div>
    </div>
  )
}
