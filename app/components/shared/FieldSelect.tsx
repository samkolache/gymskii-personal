"use client"

import type { ReactNode } from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type FieldSelectOption = { value: string; label: string }

// The one dropdown for the whole app, so every menu opens the same way.
export default function FieldSelect({
  options,
  value,
  onValueChange,
  placeholder,
  disabled,
  align = "start",
  className,
  children,
  "aria-label": ariaLabel,
}: {
  options: FieldSelectOption[]
  // "" shows the placeholder.
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  align?: "start" | "center" | "end"
  // Goes on the trigger.
  className?: string
  // A custom trigger face; replaces the value and the chevron.
  children?: ReactNode
  "aria-label"?: string
}) {
  return (
    <Select
      items={options}
      value={value || null}
      onValueChange={(v) => v != null && onValueChange(v)}
      disabled={disabled}
    >
      {children ? (
        <SelectPrimitive.Trigger aria-label={ariaLabel} className={className}>
          {children}
        </SelectPrimitive.Trigger>
      ) : (
        <SelectTrigger aria-label={ariaLabel} className={className}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
      )}
      {/* About five rows tall, so it fits below the trigger instead of
          flipping up, and wide enough to read a long name. */}
      <SelectContent
        align={align}
        alignItemWithTrigger={false}
        className="max-h-[min(10rem,var(--available-height))] w-auto max-w-72 min-w-(--anchor-width)"
      >
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
