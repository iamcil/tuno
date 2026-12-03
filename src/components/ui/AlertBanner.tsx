import type { ReactNode } from "react";
import { AlertCircle, Info } from "lucide-react";

interface AlertBannerProps {
  variant?: "neutral" | "danger";
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function AlertBanner({
  variant = "neutral",
  children,
  action,
  className = "",
}: AlertBannerProps) {
  const isDanger = variant === "danger";
  return (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-[var(--radius-lg)] border text-xs ${
        isDanger
          ? "bg-danger-bg border-danger-border text-danger-text"
          : "bg-muted border-line text-ink-secondary"
      } ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isDanger ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-danger-icon" strokeWidth={1.75} />
        ) : (
          <Info className="w-4 h-4 shrink-0 text-ink-muted" strokeWidth={1.75} />
        )}
        <div className="min-w-0">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
