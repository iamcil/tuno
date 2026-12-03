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
  xs: "h-7 px-2.5 text-xs rounded-[var(--radius-md)]",
  sm: "h-8 px-3.5 text-xs rounded-[var(--radius-md)]",
  md: "h-9 px-4 text-sm rounded-[var(--radius-md)]",
};

export function Button({
  variant = "primary",
  size = "sm",
  type = "button",
  className = "",
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`appearance-none bg-clip-padding inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus disabled:opacity-45 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
