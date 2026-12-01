import { useTranslation } from 'react-i18next'

interface ListSkeletonProps {
  /** Placeholder rows. */
  rows?: number
  /** Row height class: "h-16" for cards, "h-12" for compact rows. */
  rowClass?: string
  className?: string
}

/**
 * Loading placeholder shaped like the list that will appear (DEC-048): rows with a sweeping
 * band instead of a spinner, so the page does not jump when the data arrives. Screen readers
 * hear "Caricamento…".
 */
export function ListSkeleton({ rows = 3, rowClass = 'h-16', className = '' }: ListSkeletonProps) {
  const { t } = useTranslation('common')
  return (
    <div role="status" className={`flex flex-col gap-3 ${className}`}>
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className={`skeleton rounded-card ${rowClass}`} />
      ))}
    </div>
  )
}

interface GridSkeletonProps {
  cells?: number
  /** Grid columns and gaps, as the real grid. */
  className: string
  cellClass?: string
}

/** Placeholder for a grid of times (DEC-048). */
export function GridSkeleton({ cells = 8, className, cellClass = 'h-11' }: GridSkeletonProps) {
  const { t } = useTranslation('common')
  return (
    <div role="status" className={className}>
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: cells }, (_, i) => (
        <div key={i} aria-hidden="true" className={`skeleton rounded-control ${cellClass}`} />
      ))}
    </div>
  )
}
