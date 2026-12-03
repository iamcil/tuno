import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "outline" | "danger";
type ButtonSize = "xs" | "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-fg border border-transparent hover:bg-accent-hover",
  secondary:
    "bg-surface text-ink-strong border border-line hover:bg-hover hover:border-line-strong",
  outline:
    "bg-transparent text-ink-secondary border border-line hover:bg-hover hover:text-ink-strong",
  danger:
    "bg-danger-soft text-danger-text border border-danger-border hover:bg-danger-hover",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2.5 py-1.5 text-xs rounded-[var(--radius-md)]",
  sm: "px-3.5 py-2 text-xs rounded-[var(--radius-lg)]",
  md: "px-4 py-2.5 text-sm rounded-[var(--radius-lg)]",
};

export function Button({
  variant = "primary",
  size = "sm",
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus disabled:opacity-45 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
