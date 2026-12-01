import * as RadixSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { fieldClass, fieldLabelClass } from './fieldStyles'
import { usePortalContainer } from './portalContainer'

/** One choice: the label is what the field shows; detail and avatar only appear in the list. */
export interface SelectItem {
  /** Never empty: Radix keeps "" for "nothing chosen". */
  value: string
  label: string
  /** Second line in the list ("30 min · 25 €"). */
  detail?: string
  /** Shown after the label in the closed field too (" · 30 min · 25 €"). */
  inline?: string
  /** Two letters in a round badge ("B1"). */
  avatar?: string
  /** An icon in the round badge instead of letters ("Qualsiasi operatore"). */
  icon?: ReactNode
  disabled?: boolean
}

interface SelectProps {
  label: string
  items: readonly SelectItem[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string
  /** Form field name: Radix renders a hidden native select with it. */
  name?: string
  disabled?: boolean
  /** The label stays for screen readers only (toolbars). */
  hideLabel?: boolean
  /** Another look for the visible label (the booking page's section titles). */
  labelClassName?: string
  className?: string
  id?: string
}

/**
 * Turnora's dropdown (DEC-046), built on shadcn/ui's Select (Radix): keyboard, typeahead,
 * focus and screen-reader support come from Radix; the look follows fieldStyles. Each item
 * can carry a second line and an avatar; the chosen one has a check.
 */
export function Select({
  label,
  items,
  value,
  onValueChange,
  placeholder,
  hint,
  error,
  name,
  disabled,
  hideLabel,
  labelClassName = fieldLabelClass,
  className = '',
  id,
}: SelectProps) {
  const generatedId = useId()
  const triggerId = id ?? generatedId
  const describedBy = error ? `${triggerId}-error` : hint ? `${triggerId}-hint` : undefined
  const selected = items.find((item) => item.value === value)
  const container = usePortalContainer()

  return (
    <div className={`group flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={triggerId} className={hideLabel ? 'sr-only' : labelClassName}>
        {label}
      </label>
      <RadixSelect.Root value={value} onValueChange={onValueChange} name={name} disabled={disabled}>
        <RadixSelect.Trigger
          id={triggerId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`flex min-h-11 items-center gap-2 px-3 text-left data-placeholder:text-muted ${fieldClass(!!error)}`}
        >
          {(selected?.avatar ?? selected?.icon) && (
            <Avatar text={selected.avatar} icon={selected.icon} small />
          )}
          <span className="min-w-0 flex-1 truncate">
            <RadixSelect.Value placeholder={placeholder}>
              {selected && (
                <>
                  {selected.label}
                  {selected.inline && <span className="text-muted"> · {selected.inline}</span>}
                </>
              )}
            </RadixSelect.Value>
          </span>
          <RadixSelect.Icon asChild>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted transition-transform group-has-data-[state=open]:rotate-180"
            />
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal container={container}>
          <RadixSelect.Content
            position="popper"
            sideOffset={6}
            collisionPadding={12}
            className="z-[60] max-h-[min(var(--radix-select-content-available-height),22rem)] w-[var(--radix-select-trigger-width)] min-w-56 animate-pop-in overflow-hidden rounded-card border border-border bg-surface shadow-xl"
          >
            <RadixSelect.Viewport className="p-1.5">
              {items.map((item) => (
                <RadixSelect.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                  className="relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-control py-1.5 pr-9 pl-2.5 outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-subtle data-[state=checked]:bg-primary-soft"
                >
                  {(item.avatar ?? item.icon) && <Avatar text={item.avatar} icon={item.icon} />}
                  {/* The detail is part of the option's name (aria-labelledby points to the
                      ItemText): axe wants the visible text in the name. The closed field
                      shows the label only, from the Value above. */}
                  <RadixSelect.ItemText>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium">{item.label}</span>
                      {item.detail && (
                        <>
                          {' '}
                          <span className="text-sm text-muted">{item.detail}</span>
                        </>
                      )}
                    </span>
                  </RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator className="absolute right-2.5 text-primary-text">
                    <Check aria-hidden="true" className="size-4" strokeWidth={2.5} />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      {hint && !error && (
        <p id={`${triggerId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${triggerId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Round badge with two letters, as in the appointment details. The letters are drawn by CSS
 * (data-initials), not written as text: an option is named by its label and detail, and axe
 * counts even aria-hidden text as visible (label-content-name-mismatch).
 */
export function Avatar({
  text,
  icon,
  small,
}: {
  text?: string
  icon?: ReactNode
  small?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      data-initials={icon ? undefined : text}
      className={`flex shrink-0 items-center justify-center rounded-pill bg-subtle font-bold text-muted before:content-[attr(data-initials)] ${small ? 'size-6 text-[0.6875rem]' : 'size-8 text-xs'}`}
    >
      {icon}
    </span>
  )
}
