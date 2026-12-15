// 線で描いたアイコン（絵文字は使わない）
type P = { className?: string }
const S = ({ children, className = 'icon' }: P & { children: React.ReactNode }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
)

export const HomeIcon = (p: P) => (
  <S {...p}>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-6h4v6" />
  </S>
)
export const DrillIcon = (p: P) => (
  <S {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13 7l4 4" />
  </S>
)
export const ChartIcon = (p: P) => (
  <S {...p}>
    <path d="M4 20V4" />
    <path d="M4 20h16" />
    <path d="M8 16v-5M12 16V8M16 16v-3" />
  </S>
)
export const GearIcon = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
  </S>
)
export const JournalIcon = (p: P) => (
  <S {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M12 4v16M4 9h16" />
  </S>
)
export const CalcIcon = (p: P) => (
  <S {...p}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2" />
  </S>
)
export const ListIcon = (p: P) => (
  <S {...p}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4 6h1M4 12h1M4 18h1" />
  </S>
)
export const LinkIcon = (p: P) => (
  <S {...p}>
    <path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1" />
    <path d="M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1" />
  </S>
)
export const ClockIcon = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </S>
)
export const PlusIcon = (p: P) => (
  <S {...p}>
    <path d="M12 5v14M5 12h14" />
  </S>
)
export const ChevronIcon = (p: P) => (
  <S {...p}>
    <path d="M9 6l6 6-6 6" />
  </S>
)
export const BackIcon = (p: P) => (
  <S {...p}>
    <path d="M15 6l-6 6 6 6" />
  </S>
)
export const RefreshIcon = (p: P) => (
  <S {...p}>
    <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" />
    <path d="M20 20v-4h-4" />
  </S>
)

export const CopyIcon = (p: P) => (
  <S {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h8" />
  </S>
)

export const DownloadIcon = (p: P) => (
  <S {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </S>
)

export const TimerIcon = (p: P) => (
  <S {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2.5M9 3h6" />
  </S>
)
