import type { ReactNode } from "react";
import { PanelLeftOpen } from "lucide-react";
import { IconButton } from "../ui/IconButton";

interface PageHeadingProps {
  title: string;
  subtitle?: string;
  sidebarCollapsed?: boolean;
  onExpandSidebar?: () => void;
  actions?: ReactNode;
}

export function PageHeading({
  title,
  subtitle,
  sidebarCollapsed,
  onExpandSidebar,
  actions,
}: PageHeadingProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {sidebarCollapsed && onExpandSidebar && (
          <IconButton
            variant="surface"
            size="md"
            label="Show sidebar (Ctrl+B)"
            onClick={onExpandSidebar}
            className="hidden md:inline-flex shrink-0"
          >
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
          </IconButton>
        )}
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink-strong">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-xs text-ink-subtle">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
