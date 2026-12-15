import { useEffect, useState } from 'react'
import { ACCOUNTS_BY_TAB, ACCOUNT_TABS } from '../data/accounts'

interface Props {
  /** 「よく使う」タブに並べる科目（正解と紛らわしい科目を混ぜたもの） */
  frequent: string[]
  current: string
  onSelect: (account: string) => void
  onClose: () => void
}

const TABS = ['よく使う', ...ACCOUNT_TABS] as const

export function AccountPicker({ frequent, current, onSelect, onClose }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('よく使う')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const list = tab === 'よく使う' ? frequent : ACCOUNTS_BY_TAB[tab]
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="勘定科目を選ぶ" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head row">
          <b>勘定科目を選ぶ</b>
          <span className="spacer" />
          {current && (
            <button className="btn btn-ghost" onClick={() => onSelect('')}>
              空欄にする
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            閉じる
          </button>
        </div>
        <div className="sheet-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className="sheet-tab" onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="sheet-list">
          {list.map((a) => (
            <button key={a} className="sheet-item" onClick={() => onSelect(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
