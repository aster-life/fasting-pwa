interface Props {
  value: string
  onChange: (v: string) => void
  className?: string
}

export function TimeInput({ value, onChange, className = '' }: Props) {
  return (
    <div className={`relative ${className}`}>
      {/* 顯示層：我們自己的 24h 文字 */}
      <div className="pointer-events-none absolute inset-0 flex items-center px-3 z-10">
        <span className="text-sm font-mono">{value || '--:--'}</span>
      </div>
      {/* 原生 input：正常渲染、正常點擊，但文字透明讓顯示層接管 */}
      <input
        type="time"
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full py-2 px-3 text-sm bg-transparent outline-none cursor-pointer"
        style={{ color: 'transparent', caretColor: 'transparent' }}
      />
    </div>
  )
}
