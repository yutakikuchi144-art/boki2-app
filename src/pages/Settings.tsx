import { useRef, useState } from 'react'
import { CopyIcon, LinkIcon } from '../components/Icons'
import { appBaseUrl, copyText } from '../lib/clipboard'
import { appTopicUrl, obsidianUrl, topicLinksMarkdown } from '../lib/obsidian'
import { ALL_TOPICS } from '../lib/stats'
import { exportJson, importJson, updateData, useAppData } from '../lib/storage'

export function Settings() {
  const data = useAppData()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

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

      <ObsidianSettingsCard />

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

const KIND_LABEL = { journal: '仕訳ドリル', calc: '工業簿記の計算', kessan: '決算整理', cons: '連結' } as const

function ObsidianSettingsCard() {
  const ob = useAppData().settings.obsidian
  const [copied, setCopied] = useState('')
  const setOb = (patch: Partial<typeof ob>) =>
    updateData((d) => ({ ...d, settings: { ...d.settings, obsidian: { ...d.settings.obsidian, ...patch } } }))
  const setNote = (topic: string, name: string) => setOb({ noteMap: { ...ob.noteMap, [topic]: name } })

  const copy = async (key: string, text: string) => {
    setCopied((await copyText(text)) ? key : `失敗:${key}`)
    setTimeout(() => setCopied((c) => (c.endsWith(key) ? '' : c)), 2000)
  }
  const base = appBaseUrl()
  const kinds = ['journal', 'calc', 'kessan', 'cons'] as const

  return (
    <div className="card stack">
      <h2>Obsidian連携</h2>
      <label className="field">
        <span className="sub small">保管庫（Vault）の名前</span>
        <input className="text-input" value={ob.vault} placeholder="例：MyVault" onChange={(e) => setOb({ vault: e.target.value })} />
      </label>
      <label className="field">
        <span className="sub small">フォルダ</span>
        <input className="text-input" value={ob.folder} placeholder="会計/簿記2級" onChange={(e) => setOb({ folder: e.target.value })} />
      </label>
      <div className="sub small">
        解説の「Obsidianでノートを開く」は「フォルダ/ノート名」を開きます。ノート名は下の対応表で変えられます（空欄なら論点名と同じ）。
      </div>

      <details className="note-map">
        <summary>論点とノートの対応表・アプリのURL（{ALL_TOPICS.length}論点）</summary>
        <div className="sub small" style={{ margin: '4px 0 8px' }}>
          右のボタンで、その論点のドリルを開くURLをコピーできます。Obsidianのノートに貼ると、ノートからアプリの練習へ直接飛べます。
        </div>
        <button className="btn btn-block" onClick={() => copy('all', topicLinksMarkdown(base, ALL_TOPICS.map((t) => t.topic)))}>
          <CopyIcon />
          {copied === 'all' ? '✓ コピーしました' : '全論点のリンクをMarkdownでコピー'}
        </button>
        {kinds.map((k) => (
          <div key={k}>
            <div className="sub small" style={{ marginTop: 12 }}>
              {KIND_LABEL[k]}
            </div>
            {ALL_TOPICS.filter((t) => t.kind === k).map((t) => (
              <div className="note-row" key={t.topic}>
                <label className="field" style={{ flex: 1, minWidth: 0 }}>
                  <span className="small">{t.topic}</span>
                  <input
                    className="text-input"
                    value={ob.noteMap[t.topic] ?? ''}
                    placeholder={t.topic}
                    aria-label={`${t.topic}のノート名`}
                    onChange={(e) => setNote(t.topic, e.target.value)}
                  />
                </label>
                {ob.vault && (
                  <a className="btn icon-btn" href={obsidianUrl(ob, t.topic)} aria-label={`${t.topic}のノートをObsidianで開く`} title="ノートを開く">
                    <LinkIcon />
                  </a>
                )}
                <button
                  className="btn icon-btn"
                  aria-label={`${t.topic}のアプリURLをコピー`}
                  title="アプリのURLをコピー"
                  onClick={() => copy(t.topic, appTopicUrl(base, t.topic))}
                >
                  {copied === t.topic ? <span className="sym-ok">✓</span> : <CopyIcon />}
                </button>
              </div>
            ))}
          </div>
        ))}
        {copied.startsWith('失敗:') && <div className="notice warn">コピーできませんでした。ブラウザの権限を確認してください。</div>}
      </details>
    </div>
  )
}
