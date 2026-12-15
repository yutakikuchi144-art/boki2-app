import { useEffect } from 'react'
import { ChartIcon, DrillIcon, GearIcon, HomeIcon } from './components/Icons'
import { JOURNAL_TOPICS } from './data/journal'
import { DrillMenu } from './pages/DrillMenu'
import { Home } from './pages/Home'
import { JournalDrill, type DrillMode } from './pages/JournalDrill'
import { Records } from './pages/Records'
import { Settings } from './pages/Settings'
import { href, useRoute } from './lib/router'
import { useAppData } from './lib/storage'

const MODES: DrillMode[] = ['review', 'quick', 'mix', 'kogyo']

export function App() {
  const { path, params } = useRoute()
  const data = useAppData()

  useEffect(() => {
    document.documentElement.dataset.theme = data.settings.dark ? 'dark' : 'light'
  }, [data.settings.dark])

  const tag = params.get('tag') ?? undefined
  const mode = params.get('mode') as DrillMode | null
  const hasTopic = !!tag && JOURNAL_TOPICS.some((t) => t.topic === tag)

  let page: React.ReactNode
  let tab = 'home'
  if (path === '/drill' || path === '/drill/journal') {
    tab = 'drill'
    if (hasTopic) page = <JournalDrill key={`topic-${tag}-${location.hash}`} mode="topic" tag={tag} />
    else if (path === '/drill/journal' && mode && MODES.includes(mode)) page = <JournalDrill key={`mode-${mode}`} mode={mode} />
    else page = <DrillMenu missingTag={tag} />
  } else if (path === '/records') {
    tab = 'records'
    page = <Records />
  } else if (path === '/settings') {
    tab = 'settings'
    page = <Settings />
  } else {
    page = <Home />
  }

  const tabs = [
    { id: 'home', label: 'ホーム', to: '/', Icon: HomeIcon },
    { id: 'drill', label: 'ドリル', to: '/drill', Icon: DrillIcon },
    { id: 'records', label: '記録', to: '/records', Icon: ChartIcon },
    { id: 'settings', label: '設定', to: '/settings', Icon: GearIcon },
  ]

  return (
    <>
      <main className="app">{page}</main>
      <nav className="tabbar" aria-label="メインメニュー">
        <div className="tabbar-inner">
          {tabs.map(({ id, label, to, Icon }) => (
            <a key={id} className="tab" href={href(to)} aria-current={tab === id ? 'page' : undefined}>
              <Icon />
              {label}
            </a>
          ))}
        </div>
      </nav>
    </>
  )
}
