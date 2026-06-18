interface Props {
  active: string
  onChange: (tab: string) => void
}

const TABS = [
  { id: 'today', icon: '🏠', label: '今日' },
  { id: 'week', icon: '📅', label: '週計畫' },
  { id: 'achievement', icon: '🏆', label: '成就' },
  { id: 'settings', icon: '⚙️', label: '設定' },
]

export function NavBar({ active, onChange }: Props) {
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-slate-900/95 backdrop-blur border-t border-slate-800 z-50">
      <div className="flex">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex-1 flex flex-col items-center gap-1 py-3 transition-colors ${
              active === tab.id ? 'text-white' : 'text-slate-600'
            }`}
          >
            <span className="text-xl">{tab.icon}</span>
            <span className="text-xs">{tab.label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
