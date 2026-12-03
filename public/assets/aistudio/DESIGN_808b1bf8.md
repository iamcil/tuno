# Spool Design System & Architecture Guide

Welcome! This guide explains how **Spool** looks, how its layout is put together, and how its code is organized. It is written for anyone who knows basic HTML and CSS and wants to understand *why* things are built this way so they can recreate the exact same style and structure in a future project.

---

## 1. Visual Style & Theme

Spool uses a **clean black-and-white (monochrome) look**. Instead of bright background gradients or thick drop shadows, sections are separated by crisp `1px` border lines. Light Mode feels like clean paper; Dark Mode feels like dark matte ink.

### Color Palette (Hex Codes & Usage)

Every color lives as a CSS variable inside `src/index.css`. When the `<html>` tag has the class `dark`, the CSS variables switch automatically from the `:root` (Light Mode) colors to the `.dark` (Dark Mode) colors.

#### Backgrounds & Surfaces

| CSS Variable | Light Mode | Dark Mode | What It Is Used For |
| --- | --- | --- | --- |
| `--bg-canvas` | `#ffffff` | `#0a0a0a` | Main page background behind everything |
| `--bg-sidebar` | `#fafafa` | `#0f0f0f` | Top window title bar and left navigation sidebar |
| `--bg-surface` | `#ffffff` | `#121212` | Cards, settings panels, modals, and list containers |
| `--bg-subtle` | `#f5f5f5` | `#141414` | Text inputs, poster placeholder boxes, tab switcher track |
| `--bg-subtle-soft` | `rgba(245, 245, 245, 0.8)` | `#141414` | Media grid poster boxes and top show banner |
| `--bg-faint` | `rgba(250, 250, 250, 0.5)` | `#0f0f0f` | "Empty" boxes, retry banners, collapsible Metadata box |
| `--bg-muted` | `#f5f5f5` | `#181818` | Neutral alert banners and subtle filled chips |
| `--bg-hover` | `#f5f5f5` | `#1f1f1f` | Hover highlight on outline buttons and sidebar links |
| `--bg-hover-strong` | `rgba(229, 229, 229, 0.7)` | `#1f1f1f` | Active sidebar item and top-right window button hover |
| `--bg-elevated` | `#ffffff` | `#242424` | Active tab button inside a gray switcher bar |
| `--bg-surface-glass` | `rgba(255, 255, 255, 0.95)` | `rgba(20, 20, 20, 0.95)` | Dropdown menus and hover episode controls (`backdrop-blur`) |
| `--bg-banner-pill` | `rgba(255, 255, 255, 0.9)` | `rgba(10, 10, 10, 0.9)` | Floating "Back" button on top of the show banner |
| `--bg-backdrop` | `rgba(0, 0, 0, 0.35)` | `rgba(0, 0, 0, 0.65)` | Darkened blurred background behind open modals |

#### Borders

| CSS Variable | Light Mode | Dark Mode | What It Is Used For |
| --- | --- | --- | --- |
| `--border-default` | `#e5e5e5` | `#262626` | Standard `1px` borders around cards, inputs, sidebar, and buttons |
| `--border-subtle` | `rgba(229, 229, 229, 0.7)` | `rgba(38, 38, 38, 0.7)` | Soft horizontal divider lines inside lists, modals, and sections |
| `--border-strong` | `#d4d4d4` | `#404040` | Hover borders on cards and borders on keyboard key `<kbd>` badges |
| `--border-focus` | `#171717` | `#d4d4d4` | Outline border when you click into a text input or textarea |

#### Text Colors

| CSS Variable | Light Mode | Dark Mode | What It Is Used For |
| --- | --- | --- | --- |
| `--text-strong` | `#171717` | `#ffffff` | Main page titles (`h1`), section titles (`h2`), bold names |
| `--text-primary` | `#171717` | `#f5f5f5` | Default body text, input text, active values |
| `--text-secondary` | `#404040` | `#d4d4d4` | Descriptions, overviews, shortcut descriptions, secondary buttons |
| `--text-muted` | `#525252` | `#a3a3a3` | Form labels, sidebar links, dropdown menu items |
| `--text-subtle` | `#737373` | `#a3a3a3` | Subtitles, release years, genres, item counts |
| `--text-faint` | `#a3a3a3` | `#737373` | Input placeholders, tiny timestamps, metadata labels |
| `--text-dim` | `#d4d4d4` | `#525252` | Placeholder person icons on cast cards |

#### Accent & Danger Colors

| CSS Variable | Light Mode | Dark Mode | What It Is Used For |
| --- | --- | --- | --- |
| `--accent-bg` | `#171717` | `#ffffff` | Main action buttons ("Sign In", "Save Entry"), watched episodes, rating bars |
| `--accent-hover` | `#262626` | `#e5e5e5` | Hover state for primary black/white buttons |
| `--accent-fg` | `#ffffff` | `#0a0a0a` | Text color on top of `--accent-bg` |
| `--danger-bg` | `rgba(255, 241, 242, 0.9)` | `rgba(76, 5, 25, 0.45)` | Sign-in / sign-up error banner background |
| `--danger-bg-soft` | `rgba(255, 241, 242, 0.65)` | `rgba(76, 5, 25, 0.3)` | "Delete Account" button & confirmation box background |
| `--danger-bg-hover` | `#ffe4e6` | `rgba(76, 5, 25, 0.6)` | Hover state for danger buttons |
| `--danger-border` | `rgba(254, 205, 211, 0.8)` | `rgba(159, 18, 57, 0.6)` | `1px` rose border around error banners & delete confirmation |
| `--danger-text` | `#881337` | `#ffe4e6` | Main text inside error banners & delete warning |
| `--danger-text-muted` | `#be123c` | `#fda4af` | Inline form error messages in Settings |
| `--danger-icon` | `#be123c` | `#fda4af` | Alert circle icon inside danger banners |

*Special fixed-contrast buttons:* On the Media Details page, the **Add / Tracking Status** button directly under the poster always stays crisp white (`#ffffff` background with `#0a0a0a` text), and the active **Favorite Heart** icon renders in pure white (`#ffffff`) inside a dark badge (`#171717` / `#181818`).

---

### Typography & Font Sizes

Spool loads three Google Fonts in `index.html`:

1. **`Plus Jakarta Sans`** (`font-display`) — Used for page headings, card titles, modal titles, and the app name. Uses tight letter-spacing (`tracking-tight`) so titles feel crisp and modern.
2. **`DM Sans`** (`font-sans`) — Default font for paragraphs, buttons, inputs, and navigation labels.
3. **`JetBrains Mono`** (`font-mono`) — Used for numbers, episode counts (`3 / 16`), ratings (`8.5 / 10`), dates, TMDB IDs (`#2001`), version numbers (`v0.1.0`), and keyboard shortcut keys. Always paired with `tabular-nums` so numbers line up vertically without shifting width.

#### Font Size Scale

Defined in `:root` in `src/index.css` and connected to Tailwind's `text-*` utilities inside `@theme inline`:

| Class | CSS Variable | Size | Used For |
| --- | --- | --- | --- |
| `text-2xs` | `--font-size-2xs` | `11px` (`0.6875rem`) | Version badge, tiny status badges, `<kbd>` keybind keys, metadata keys |
| `text-xs` | `--font-size-xs` | `12px` (`0.75rem`) | Form labels, small buttons, card year/type row, dropdown options |
| `text-sm` | `--font-size-sm` | `14px` (`0.875rem`) | Standard body copy, nav items, search bars, list item titles |
| `text-base` | `--font-size-base` | `16px` (`1rem`) | Section card titles (`Account`, `Appearance`), media details metadata values |
| `text-lg` | `--font-size-lg` | `18px` (`1.125rem`) | Modal titles (`Your Entry`), `Episodes` and `Cast` section headings |
| `text-2xl` | `--font-size-2xl` | `24px` (`1.5rem`) | Page `<h1>` on mobile screens and Sign In heading |
| `text-3xl` | `--font-size-3xl` | `30px` (`1.875rem`) | Page `<h1>` on tablet/desktop screens (`Home`, `Browse`, `Profile`, `Settings`, `Keybinds`) |
| `text-4xl` / `text-5xl` | `--font-size-4xl` / `5xl` | `36px` / `48px` | Hero title on the Media Details page |

---

### Spacing & Margin Rules

Everything sits on a consistent `4px` spacing rhythm:

- **Title Bar height** (`--titlebar-height`): `32px` (`2rem`)
- **Left Sidebar width** (`--sidebar-width`): `260px` (`16.25rem`)
- **Main Page padding**: `24px` (`--space-page-x: 1.5rem`) on mobile, `32px` (`--space-page-x-lg: 2rem`) on larger screens. *(Exception: the Media Details page goes edge-to-edge so its banner spans full width.)*
- **Card & Modal inner padding** (`--space-card`): `24px` (`1.5rem`)
- **Vertical gap between major sections** (`--space-section` / `space-y-8`): `32px` (`2rem`)
- **Centered reading widths**:
  - Standard & Browse grids: `max-w-6xl` (`1152px`)
  - Admin management pages: `max-w-5xl` (`1024px`)
  - Profile, Settings, and Keybinds pages: `max-w-3xl` (`768px`)

---

### Border Radiuses

| CSS Variable | Size | Where It Is Used |
| --- | --- | --- |
| `--radius-xs` | `4px` (`0.25rem`) | Tiny favorite heart badge in profile lists |
| `--radius-sm` | `6px` (`0.375rem`) | Status badges, `<kbd>` shortcut boxes, favorite corner badge |
| `--radius-md` | `8px` (`0.5rem`) | Sidebar nav links, extra-small buttons, dropdown items, episode number buttons |
| `--radius-lg` | `12px` (`0.75rem`) | Normal buttons, search bars, text inputs, dropdown menus, poster cards |
| `--radius-xl` | `16px` (`1rem`) | Modals, Settings/Profile containers, Admin stat cards, empty state boxes |
| `rounded-none` | `0px` | Minimize / Maximize / Close window buttons so they touch the corner cleanly |

---

### How CSS Variables Tie Everything Together

Think of `src/index.css` as the **single control panel** for the entire app's appearance:

1. **`:root`** defines all raw values (Light Mode colors, spacing, radiuses, font sizes).
2. **`.dark`** overrides *only* the color variables with Dark Mode hex codes. Spacing, radiuses, and font sizes stay the same.
3. **`@theme inline`** connects those CSS variables to Tailwind utility names like `bg-canvas`, `text-ink-strong`, `border-line`, and `text-3xl`.

Because of this setup, components never need long `bg-white dark:bg-[#121212]` chains everywhere—writing `bg-surface text-ink-strong border-line` automatically works in both Light and Dark mode!

---

## 2. Layout & Navigation

Spool uses a **full-screen desktop app frame** (`h-screen w-screen overflow-hidden flex flex-col`). The outer window never scrolls; instead, only the main content pane scrolls inside the frame.

```
+-----------------------------------------------------------------------+
| v0.1.0                           TitleBar (32px)       [_]  [□]  [X]  |
+------------------+----------------------------------------------------+
| Spool            | (Mobile TopBar - hidden on desktop)                |
+------------------+----------------------------------------------------+
|                  |                                                    |
|  Home            |                                                    |
|  Browse      26  |              Main Content Area                     |
|  Profile         |         (scrolls independently inside)             |
|                  |                                                    |
|                  |                                                    |
|                  |                                                    |
| ---------------- |                                                    |
|  Keybinds        |                                                    |
|  Settings        |                                                    |
|  Log Out         |                                                    |
+------------------+----------------------------------------------------+
   Sidebar (260px)
```

### App Shell Parts

1. **UI Zoom Wrapper (`App.tsx`)**: Wraps the entire app so pressing `Ctrl + +`, `Ctrl + -`, or `Ctrl + 0` (or using Settings) cleanly scales the whole interface (`0.7x` to `1.8x`) using CSS `transform: scale(...)` while keeping the outer screen locked.
2. **Custom Title Bar (`TitleBar.tsx`)**: A `32px`-tall strip across the very top. On the left, it shows only the app version (`v0.1.0`). On the right, it has flush, square-cornered window controls (Minimize, Maximize/Restore, Close) wired to Tauri desktop window APIs (with browser fullscreen fallback).
3. **Left Sidebar (`Sidebar.tsx`)**: `260px` wide on desktop (and slides in as an overlay on mobile via the hamburger button in `TopBar.tsx`).
   - Top header (`56px` tall) shows the app name **Spool**.
   - Middle navigation list switches pages.
   - Bottom pinned footer holds **Keybinds**, **Settings**, and **Log Out**.
4. **Main Content Area (`AppShell.tsx`)**: Renders whichever page is selected (`Home`, `Browse`, `Profile`, `Keybinds`, `Settings`, or Admin pages), or switches full-bleed to `MediaDetailPage` whenever you click a movie/show card.

### Normal User vs. Admin Experience

The sidebar and available features adapt automatically based on the signed-in user's `role`:

- **Normal User (`role: "user"`)**:
  - **Sidebar**: `Home`, `Browse`, `Profile` + `Keybinds`, `Settings`, `Log Out`.
  - **Features**: Personal "Watching" grid and deletable "Activity Feed" on `Home`; catalog filtering/searching on `Browse`; `Favorites` horizontal slider and status-grouped lists (`Watching`, `Completed`, `Paused`, `Plan to Watch`, `Dropped`) on `Profile`; interactive episode grids, rating bar, favorite heart, and `Your Entry` editor modal on `MediaDetailPage`; username/password/activity-logging/account-deletion controls in `Settings`.
- **Admin (`role: "admin"`)**:
  - **Sidebar**: `Home`, `Browse`, `User Management`, `Entry Management` + `Keybinds`, `Settings`, `Log Out`.
  - **Features**: Overview dashboard (`Total Users`, `Total Show / Movie Entries`, `Movies`, `TV Shows`) on `Home`; read-only catalog inspection on `Browse` and `MediaDetailPage` (admins do not have personal tracking lists, favorites, or activity feeds); user search and deletion in `User Management`; full catalog entry editing (title, genres, cast list, episodes, etc.) in `Entry Management`.

---

## 3. Core UI Components

Shared building blocks live in `src/components/ui/` alongside a few core shared widgets in `src/components/`:

| Component | What It Looks Like | When To Use It |
| --- | --- | --- |
| **`Button`** | Rounded (`12px` or `8px`) button in 4 styles: `primary` (black in light / white in dark), `secondary` (surface + border), `outline` (transparent + border), and `danger` (soft rose tint). | Every clickable text action across forms, modals, and toolbars. |
| **`IconButton`** | Square icon-only button (`24px` to `36px`) in `outline`, `surface`, `ghost`, or `solid` styles. | Close (`X`) buttons, `+` / `-` steppers, delete trash icons, slider arrows. |
| **`Modal`** | Centered floating card (`max-w-lg` or `max-w-2xl`) over a blurred dark backdrop, with a title, optional subtitle, `X` close button, and `Esc`-key support. | Pop-up editors like **Your Entry** (`MediaDetailPage`) and **Edit Entry** (`AdminEntriesPage`). |
| **`HorizontalSlider`** | Horizontal scrolling row with hidden scrollbars and external `36px` left/right chevron buttons placed *outside* the card track (`-left-11` / `-right-11`) that appear automatically only when cards overflow. | Horizontal rows like **Favorites** (`ProfilePage`) and **Cast** (`MediaDetailPage`). |
| **`MediaCard` & `FavoriteMediaCard`** | Vertical `2:3` poster card with year/type above and title below (`MediaCard`), plus optional quick `+`/`-` progress overlay and tracking toggle; `FavoriteMediaCard` puts a white heart badge in the top-right corner of the poster. | Any grid (`Home`, `Browse`) or slider (`Profile` Favorites) showing movies/shows. Also includes `MediaCardSkeletonGrid` for loading pulses. |
| **`StatusBadge`** | Small monospace label (`11px`), either plain muted text or bordered chip. | User roles (`Admin` / `User`), `Protected` tags, and `#tmdb_id` numbers. |
| **`SearchInput`** | Full input with left magnifying glass icon, clear (`X`) button, and `data-search-input="true"` so pressing `/` focuses it automatically. | Filtering lists on `Browse`, `User Management`, and `Entry Management`. |
| **`AlertBanner`** | Rounded status/error box with three modes: neutral info box, red `danger` box with alert icon, or a Retry box with a built-in `Retry` button. | Form errors, delete errors, or failed API fetch screens. |
| **`SelectDropdown`** | Custom monochrome dropdown menu (`role="listbox"`) that closes on outside click or `Esc`. | Type/genre/sort filters, tracking status pickers, and season selectors. |

*Note on icons:* All icons come from **`lucide-react`** using a consistent thin stroke (`strokeWidth={1.75}` for standard UI icons).

---

## 4. Data & App Flow

### Media vs. UserEntry (How Data Is Separated)

Keeping shared catalog info separate from personal tracking info prevents duplication and keeps admin edits cleanly synced for every user:

1. **`Media`** (Shared Catalog — `media` table in SQLite):
   - Describes *what the movie or show is*: `tmdb_id`, `media_type` (`"movie"` or `"tv"`), `title`, `overview`, `poster_path`, `backdrop_path`, `release_date`, `genres[]`, `vote_average`, `runtime` (movies), `number_of_seasons` & `number_of_episodes` (TV shows), and `cast[]` (`{ name, character }`).
   - Everyone sees the same `Media` catalog. Only Admins can edit it.

2. **`UserEntry`** (Personal Tracking — `user_entries` table in SQLite):
   - Describes *one user's relationship to a `Media` item*, linked by `user_id` + `tmdb_id`: `id`, `status` (`Watching`, `Completed`, `Paused`, `Plan to Watch`, `Dropped`), `user_rating` (`1–10` or `null`), `progress` (episodes or watches), `current_season`, `rewatch_count`, `notes`, `is_favorite`, and `updated_at`.
   - When TV episode progress reaches `number_of_episodes`, the status automatically switches to `Completed`.

3. **`ActivityLogItem`** (`activity_logs` table in SQLite):
   - Stores a short summary of user actions (adding, updating, removing entries, or account updates) when `activity_logging_enabled` is turned on in Settings.

### Local Storage vs. SQLite Database

- **Browser `localStorage`** (`src/lib/storage.ts`): Stores **only visual preferences** (`spool_theme` for Dark/Light mode and `spool_app_zoom` for UI zoom). No passwords or tracking lists are stored in `localStorage`.
- **SQLite (`spool.db`)** (`server/db.ts`): Stores all permanent data (`users`, `sessions`, `media`, `user_entries`, `activity_logs`). When you sign in, the server gives the browser a random session token (kept safely in JavaScript memory inside `src/lib/auth.ts`) and saves a SHA-256 hash of that token in `sessions`.

### How Pages Talk to the Backend

1. **Page / Component** calls an action handler passed down from `AppShell.tsx` (for example, clicking `+` on an episode calls `onSetProgress`).
2. **`AppShell.tsx`** calls a clean helper function in `src/lib/api.ts` (for example, `upsertUserEntry(tmdbId, payload)`).
3. **`src/lib/api.ts`** sends a `fetch("/api/...")` HTTP request with `Authorization: Bearer <token>` in the header.
4. **Express Backend (`server.ts`)** verifies the session token and user role via `server/db.ts`, validates the request, updates `spool.db`, records an activity log if enabled, and sends JSON back.
5. **`AppShell.tsx`** updates React state (`entriesByMediaId` / `mediaCatalog` / `activities`) so the UI refreshes immediately.

---

## 5. How to Recreate From Scratch

If you are starting a brand-new app and want this exact visual style and clean structure, build it in this order:

1. **Set up Fonts & Theme CSS First (`index.html` + `src/index.css`)**
   - Load `Plus Jakarta Sans`, `DM Sans`, and `JetBrains Mono` in `index.html`, plus the tiny `<script>` in `<head>` that adds `.dark` before first paint so the page never flashes white.
   - Copy `:root`, `.dark`, and `@theme inline` tokens into `src/index.css` so all surfaces, borders, text colors, radiuses, and font sizes are driven by CSS variables from day one.
2. **Define Types & Constants (`src/types/*` + `src/lib/constants.ts`)**
   - Write down your core data shapes (`Media`, `UserEntry`, status lists, filter options, and keybinds) in one place before building screens.
3. **Build the App Shell (`TitleBar`, `Sidebar`, `TopBar`, `AppShell`)**
   - Lock the outer viewport (`h-screen w-screen overflow-hidden flex flex-col`) with a `32px` top bar, `260px` left sidebar, and an independently scrolling `<main>` area.
4. **Create Core UI Building Blocks (`src/components/ui/*`)**
   - Build `Button`, `IconButton`, `Modal`, `SearchInput`, `StatusBadge`, `AlertBanner`, `HorizontalSlider`, and `SelectDropdown` once so every page shares identical borders, spacing, and focus rings.
5. **Connect Backend & Persistence (`server/constants.ts`, `server/auth.ts`, `server/db.ts`, `server.ts`)**
   - Create SQLite tables (`users`, `sessions`, plus your app data tables), add session token checks, expose `/api/*` JSON routes, and create thin `fetch()` helpers in `src/lib/api.ts`.
6. **Assemble Individual Pages (`AuthView`, `Home`, `Browse`, `Detail`, `Profile`, `Settings`, `Keybinds`)**
   - Compose each page using your shared UI components and CSS tokens—never hardcoding hex colors inside components—and verify both Light and Dark mode as you go.
