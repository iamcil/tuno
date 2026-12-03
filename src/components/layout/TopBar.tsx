import { Menu } from "lucide-react";
import type { NavPage } from "../../types/piano";
import { APP_NAME } from "../../lib/constants";
import { IconButton } from "../ui/IconButton";

interface TopBarProps {
  activePage: NavPage;
  onOpenMobileMenu: () => void;
}

const PAGE_LABELS: Record<NavPage, string> = {
  play: "Play",
  studio: "Studio",
  theory: "Chords & Scales",
  recordings: "Recordings",
  keybinds: "Shortcuts",
  settings: "Settings",
};

export function TopBar({ activePage, onOpenMobileMenu }: TopBarProps) {
  return (
    <header className="md:hidden h-12 px-4 flex items-center justify-between border-b border-line bg-sidebar shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <IconButton
          variant="ghost"
          size="sm"
          label="Open navigation menu"
          onClick={onOpenMobileMenu}
        >
          <Menu className="w-4 h-4" strokeWidth={1.75} />
        </IconButton>
        <span className="flex items-center gap-1.5 font-display text-sm font-semibold text-ink-strong truncate">
          <img
            src="./logo.svg"
            alt=""
            aria-hidden="true"
            className="w-5 h-5 shrink-0 invert dark:invert-0"
          />
          <span className="truncate">{APP_NAME}</span>
        </span>
      </div>
      <span className="text-xs text-ink-subtle whitespace-nowrap">
        {PAGE_LABELS[activePage]}
      </span>
    </header>
  );
}
