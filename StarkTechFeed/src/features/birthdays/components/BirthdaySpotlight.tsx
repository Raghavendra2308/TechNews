import { useLiveQuery } from 'dexie-react-hooks'
import { useQuery } from '@tanstack/react-query'
import { appDb } from '../../../shared/database/db'
import { listAssets } from '../../../shared/database/assetsRepository'
import { useAssetUrl } from '../../../shared/hooks/useAssetUrl'
import { getLocalDateKey } from '../../../shared/utils/time'
import { findBirthdaysOnDate } from '../repositories/birthdayRepository'
import type { BirthdayRecord } from '../../../shared/database/schema'

function Photo({ b }: { b: BirthdayRecord }) {
  const assetsQ = useQuery({
    queryKey: ['assets', 'birthday-photo', b.id],
    enabled: !b.photoUrl,
    staleTime: Infinity,
    queryFn: () => b.id == null ? [] : listAssets(appDb, 'birthday-photo', b.id),
  })
  const { url: blobUrl } = useAssetUrl(assetsQ.data?.[0]?.id ?? null)
  const url = b.photoUrl ?? blobUrl

  if (url) return (
    <img src={url} alt=""
      className="h-[clamp(42px,4vw,60px)] w-[clamp(42px,4vw,60px)]
        shrink-0 rounded-full border-2 border-accent/50 object-cover" />
  )
  return (
    <span className="grid h-[clamp(42px,4vw,60px)] w-[clamp(42px,4vw,60px)]
      shrink-0 place-items-center rounded-full border-2 border-accent/40
      bg-accent/10 font-display font-bold text-accent
      text-[clamp(14px,1.4vw,22px)]"
      aria-hidden="true">
      {b.name.slice(0,1).toUpperCase()}
    </span>
  )
}

export function BirthdaySpotlight() {
  const birthdays = useLiveQuery<BirthdayRecord[]>(
    () => findBirthdaysOnDate(appDb, getLocalDateKey()), [],
  ) ?? []

  if (birthdays.length === 0) return null

  return (
    <aside className="flex flex-col gap-[clamp(8px,0.9vh,14px)] overflow-hidden
      rounded-2xl border border-accent/25 bg-ink-900
      p-[clamp(12px,1.4vw,20px)]"
      aria-label="Birthdays today">

      <div className="flex items-center gap-2">
        <span aria-hidden="true">🎉</span>
        <span className="font-display text-[clamp(11px,1.1vh,15px)]
          font-semibold tracking-[.1em] text-accent">
          {birthdays.length > 1 ? 'BIRTHDAYS' : 'BIRTHDAY'} TODAY
        </span>
      </div>

      <ul className="flex flex-col gap-3">
        {birthdays.map(b => (
          <li key={b.id}
            className="flex items-center gap-3 overflow-hidden rounded-xl
              border border-ink-700 bg-ink-850 p-3">
            <Photo b={b} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display font-semibold text-white
                text-[clamp(12px,1.2vw,18px)]">{b.name}</p>
              {(b.department || b.designation) && (
                <p className="mt-0.5 truncate text-[clamp(10px,0.9vw,13px)] text-ink-400">
                  {[b.department, b.designation].filter(Boolean).join(' · ')}
                </p>
              )}
              <p className="mt-1 text-[clamp(10px,0.85vw,12px)] font-medium text-accent/80">
                Wishing you a wonderful birthday! 🎂
              </p>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  )
}
