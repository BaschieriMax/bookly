import { useId, type Ref, type TextareaHTMLAttributes } from 'react'
import { fieldClass, fieldLabelClass } from './fieldStyles'

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
  hint?: string
  ref?: Ref<HTMLTextAreaElement>
}

/** Labelled textarea with accessible error and hint messages, like TextField. */
export function TextAreaField({
  label,
  error,
  hint,
  id,
  className = '',
  ref,
  ...props
}: TextAreaFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const describedBy = [error ? `${inputId}-error` : null, hint ? `${inputId}-hint` : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`group flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={inputId} className={fieldLabelClass}>
        {label}
      </label>
      <textarea
        id={inputId}
        ref={ref}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`px-3 py-2 ${fieldClass(!!error)}`}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
