"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export interface MultiCheckOption {
  value: string;
  label: string;
}

export interface MultiCheckListProps {
  options: MultiCheckOption[];
  value: string[];
  onChange: (value: string[]) => void;
  emptyText?: string;
  invalid?: boolean;
  className?: string;
}

/**
 * A scrollable checkbox list for picking several items (guides of a
 * group, groups of a workshop). Keeps the order things were picked in, so
 * the first pick stays first (the BE treats the first guide as primary).
 */
export function MultiCheckList({
  options,
  value,
  onChange,
  emptyText = "لا توجد خيارات.",
  invalid,
  className,
}: MultiCheckListProps) {
  if (options.length === 0) {
    return (
      <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
        {emptyText}
      </p>
    );
  }

  return (
    <div
      aria-invalid={invalid}
      className={cn(
        "max-h-40 space-y-2 overflow-y-auto rounded-md border px-3 py-2",
        invalid && "border-destructive",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className="flex cursor-pointer items-center gap-2 text-sm"
        >
          <Checkbox
            checked={value.includes(option.value)}
            onCheckedChange={(checked) =>
              onChange(
                checked
                  ? [...value, option.value]
                  : value.filter((v) => v !== option.value),
              )
            }
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
