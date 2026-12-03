import type { ButtonHTMLAttributes, ReactNode } from "react";

type IconButtonVariant = "outline" | "surface" | "ghost" | "solid";
type IconButtonSize = "xs" | "sm" | "md";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  label: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<IconButtonVariant, string> = {
  outline:
    "bg-transparent border border-line text-ink-secondary hover:bg-hover hover:text-ink-strong",
  surface:
    "bg-surface border border-line text-ink-secondary hover:bg-hover hover:border-line-strong hover:text-ink-strong",
  ghost:
    "bg-transparent border border-transparent text-ink-muted hover:bg-hover hover:text-ink-strong",
  solid:
    "bg-accent border border-transparent text-accent-fg hover:bg-accent-hover",
};

const SIZE_CLASSES: Record<IconButtonSize, string> = {
  xs: "w-6 h-6 rounded-[var(--radius-sm)]",
  sm: "w-8 h-8 rounded-[var(--radius-md)]",
  md: "w-9 h-9 rounded-[var(--radius-md)]",
};

export function IconButton({
  variant = "outline",
  size = "sm",
  label,
  className = "",
  children,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`appearance-none bg-clip-padding inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus disabled:opacity-40 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
