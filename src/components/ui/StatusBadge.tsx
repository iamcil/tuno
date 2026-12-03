import type { ReactNode } from "react";

interface StatusBadgeProps {
  variant?: "muted" | "chip";
  children: ReactNode;
  className?: string;
}

export function StatusBadge({
  variant = "muted",
  children,
  className = "",
}: StatusBadgeProps) {
  if (variant === "chip") {
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 text-2xs font-mono tabular-nums bg-muted border border-line rounded-[var(--radius-sm)] text-ink-muted whitespace-nowrap shrink-0 ${className}`}
      >
        {children}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center text-2xs font-mono tabular-nums text-ink-subtle whitespace-nowrap shrink-0 ${className}`}
    >
      {children}
    </span>
  );
}
