import { getCategoryLabel } from '../../../shared/constants/categoryLabels'

export function CategoryBar({
  categories,
  selected,
  onSelect,
}: {
  categories: string[]
  selected?: string
  onSelect: (category?: string) => void
}) {
  const all = ['', ...categories]

  return (
    <nav className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5"
      aria-label="Filter by category">
      {all.map(cat => {
        const isAll    = cat === ''
        const isActive = isAll ? !selected : selected === cat
        const label    = isAll ? 'All' : getCategoryLabel(cat)
        return (
          <button key={cat || '__all__'} type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(isAll ? undefined : cat)}
            className={`shrink-0 rounded-full px-[clamp(8px,0.9vw,14px)]
              py-[clamp(3px,0.4vh,7px)] font-semibold transition-all
              text-[clamp(10px,0.9vh,13px)]
              ${isActive
                ? 'bg-accent text-ink-950'
                : 'border border-ink-600 bg-ink-850 text-ink-300 hover:border-accent/50 hover:text-accent'
              }`}>
            {label}
          </button>
        )
      })}
    </nav>
  )
}
