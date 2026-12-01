import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { fieldClass, fieldLabelClass } from './fieldStyles'
import { usePortalContainer } from './portalContainer'

export interface ComboboxItem {
  value: string
  label: string
  detail?: string
  /** Extra words the search matches (country, IANA id…). */
  keywords?: string[]
}

interface ComboboxProps {
  label: string
  items: readonly ComboboxItem[]
  value: string
  onValueChange: (value: string) => void
  searchPlaceholder: string
  empty: string
  hint?: string
  error?: string
  className?: string
}

/**
 * Searchable dropdown for long lists (DEC-046): shadcn/ui's Combobox, a Radix Popover with a
 * cmdk Command inside. Same field look as Select; typing filters by label and keywords.
 */
export function Combobox({
  label,
  items,
  value,
  onValueChange,
  searchPlaceholder,
  empty,
  hint,
  error,
  className = '',
}: ComboboxProps) {
  const id = useId()
  const listId = `${id}-list`
  const [open, setOpen] = useState(false)
  const container = usePortalContainer()
  const selected = items.find((item) => item.value === value)
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={`group flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`flex min-h-11 items-center gap-2 px-3 text-left ${fieldClass(!!error)}`}
          >
            <span className="min-w-0 flex-1 truncate">
              {selected?.label ?? value}
              {selected?.detail && <span className="text-muted"> · {selected.detail}</span>}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Content
            align="start"
            sideOffset={6}
            collisionPadding={12}
            className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-64 animate-pop-in overflow-hidden rounded-card border border-border bg-surface shadow-xl"
          >
            <Command label={label}>
              <div className="flex items-center gap-2 border-b border-border px-3">
                <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
                <Command.Input
                  placeholder={searchPlaceholder}
                  // 16 px: iOS zooms into smaller fields.
                  className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
                />
              </div>
              <Command.List id={listId} className="max-h-72 overflow-y-auto p-1.5">
                <Command.Empty className="px-2.5 py-3 text-sm text-muted">{empty}</Command.Empty>
                {items.map((item) => (
                  <Command.Item
                    key={item.value}
                    value={item.value}
                    keywords={[item.label, ...(item.keywords ?? [])]}
                    onSelect={() => {
                      onValueChange(item.value)
                      setOpen(false)
                    }}
                    data-current={item.value === value}
                    className="relative flex min-h-11 cursor-pointer flex-col justify-center rounded-control py-1.5 pr-9 pl-2.5 outline-none select-none data-[current=true]:bg-primary-soft data-[selected=true]:bg-subtle"
                  >
                    <span className="font-medium">{item.label}</span>
                    {item.detail && <span className="text-sm text-muted">{item.detail}</span>}
                    {item.value === value && (
                      <Check
                        aria-hidden="true"
                        className="absolute right-2.5 size-4 text-primary-text"
                        strokeWidth={2.5}
                      />
                    )}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
