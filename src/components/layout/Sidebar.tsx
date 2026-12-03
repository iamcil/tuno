import {
  AudioLines,
  Keyboard,
  Layers,
  ListMusic,
  PanelLeftClose,
  Piano,
  Settings,
  X,
} from "lucide-react";
import type { NavPage } from "../../types/piano";
import { APP_NAME } from "../../lib/constants";
import { IconButton } from "../ui/IconButton";

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  recordingCount: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activePage,
  onNavigate,
  recordingCount,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const mainItems: Array<{
    id: NavPage;
    label: string;
    icon: typeof Piano;
    count?: number;
  }> = [
    { id: "play", label: "Play", icon: Piano },
    { id: "studio", label: "Studio", icon: ListMusic },
    { id: "theory", label: "Chords & Scales", icon: Layers },
    {
      id: "recordings",
      label: "Recordings",
      icon: AudioLines,
      count: recordingCount > 0 ? recordingCount : undefined,
    },
  ];

  const footerItems: Array<{
    id: NavPage;
    label: string;
    icon: typeof Keyboard;
  }> = [
    { id: "keybinds", label: "Shortcuts", icon: Keyboard },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="h-full flex flex-col bg-sidebar border-r border-line w-[var(--sidebar-width)] select-none">
      {/* Top 56px Brand Header */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-line shrink-0">
        <button
          type="button"
          onClick={() => handleSelect("play")}
          className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-ink-strong whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity"
        >
          <img
            src="./logo.svg"
            alt=""
            aria-hidden="true"
            className="w-6 h-6 shrink-0 invert dark:invert-0"
          />
          <span>{APP_NAME}</span>
        </button>

        <div className="flex items-center gap-1">
          <IconButton
            variant="ghost"
            size="sm"
            label="Collapse sidebar (Ctrl+B)"
            onClick={onToggleCollapse}
            className="hidden md:inline-flex"
          >
            <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
          </IconButton>

          {mobileOpen && (
            <IconButton
              variant="ghost"
              size="sm"
              label="Close navigation"
              onClick={onCloseMobile}
              className="md:hidden"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </IconButton>
          )}
        </div>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Main navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {mainItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-sm rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-hover-strong text-ink-strong font-medium"
                  : "text-ink-muted hover:bg-hover hover:text-ink-strong"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span className="text-2xs font-mono tabular-nums text-ink-subtle">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Pinned Bottom Footer */}
      <div className="p-3 border-t border-line space-y-1 shrink-0">
        {footerItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full px-3 py-2 flex items-center gap-2.5 text-sm rounded-[var(--radius-md)] transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-hover-strong text-ink-strong font-medium"
                  : "text-ink-muted hover:bg-hover hover:text-ink-strong"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {!collapsed && (
        <aside className="hidden md:block shrink-0 h-full">{navContent}</aside>
      )}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden bg-backdrop backdrop-blur-xs flex"
          onClick={onCloseMobile}
        >
          <aside className="h-full" onClick={(e) => e.stopPropagation()}>
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
