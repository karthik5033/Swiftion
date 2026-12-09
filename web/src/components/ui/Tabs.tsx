import clsx from 'clsx'

export interface TabItem {
  id: string
  label: string
  badge?: string | number
}

export interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  className?: string
}

export function Tabs({ items, value, onChange, className }: TabsProps) {
  return (
    <div
      role="tablist"
      className={clsx(
        'inline-flex items-center gap-1 rounded-control border border-line bg-mist p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-[4px] px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'bg-paper text-ink shadow-soft'
                : 'text-slate hover:text-ink',
            )}
          >
            <span>{item.label}</span>
            {item.badge !== undefined ? (
              <span className="tnum text-xs text-faint">{item.badge}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
