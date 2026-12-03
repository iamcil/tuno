import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: "md" | "lg";
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = "md",
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-backdrop backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${
          size === "lg" ? "max-w-2xl" : "max-w-lg"
        } bg-surface border border-line rounded-[var(--radius-xl)] p-6 text-ink`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-line-subtle">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold tracking-tight text-ink-strong">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs text-ink-subtle">{subtitle}</p>
            )}
          </div>
          <IconButton variant="ghost" size="sm" label="Close modal" onClick={onClose}>
            <X className="w-4 h-4" strokeWidth={1.75} />
          </IconButton>
        </div>
        <div className="pt-5">{children}</div>
      </div>
    </div>
  );
}
