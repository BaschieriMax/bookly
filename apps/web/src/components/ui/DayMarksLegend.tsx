import type { DayMarkKind } from './dayMarks'

interface DayMarksLegendProps {
  /** Kinds explained, in this order, each with its own words ("Pieno", "Tutto prenotato"). */
  items: readonly { kind: DayMarkKind; label: string }[]
  className?: string
}

/** Small key under a calendar with marked days (DEC-056): the sample looks like the day. */
export function DayMarksLegend({ items, className = '' }: DayMarksLegendProps) {
  return (
    <ul className={`flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted ${className}`}>
      {items.map(({ kind, label }) => (
        <li key={kind} className="flex items-center gap-1.5">
          {kind === 'full' && (
            <span aria-hidden="true" className="size-1.5 rounded-pill bg-warning" />
          )}
          {kind === 'closed' && (
            <span aria-hidden="true" className="font-normal text-muted line-through">
              24
            </span>
          )}
          {kind === 'absent' && (
            <span
              aria-hidden="true"
              className="size-3.5 rounded-[4px] border border-warning/40 bg-warning-soft"
            />
          )}
          {label}
        </li>
      ))}
    </ul>
  )
}
