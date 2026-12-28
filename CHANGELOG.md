# Changelog

All notable changes to FretDeck are documented in this file.

## Unreleased

## 2026-12-28 — Synced Comments Pane

### Added
- **Synced comments pane** beside lyrics in **Practice Mode** and **Stage Mode** (`LyricsCommentsSplit`):
  - Renders side-by-side on iPad/desktop (`md:grid-cols-2`) and stacks on narrow phones.
  - Matches the lyrics box height, line count, font size, and line height so cues stay aligned line-by-line (re-measures on edit, font-size change, and viewport resize/rotation).
  - Lives inside the same scroll container as the lyrics, so manual scrolling and Stage Mode Auto-Scroll move both panes together at the exact same speed.
  - Editable inline in both Practice and Stage Mode (persists automatically via `localStorage` using functional state updates).
- **Comments editor in Library (`SongEditorModal`)**:
  - Side-by-side Lyrics & Comments textareas with synced row count for editing each song's comments directly from the Library.
- **Backwards-compatible `comments` field** on songs: normalized to `''` when loading older `localStorage` entries or JSON backups, and included automatically in JSON exports.
- Added demo comments to built-in `DEMO_DATA` songs.
- Started this `CHANGELOG.md` to track future versions.

### Fixed
- Added trailing newline at EOF in `app.js`.

## 2026-12-28 (`a810712`)

### Fixed
- Pinned Tailwind Play CDN to `3.4.17` in `index.html` (Play CDN rejects `3.4.19`, which broke styling across the app).

## 2026-12-28 (`d0050d9`)

### Changed
- Pinned CDN script versions in `index.html` (React/ReactDOM `18.3.1`, `@babel/standalone` `7.29.9`, Tailwind Play CDN) while keeping zero-build setup.
- Removed unused `class="dark"` and `darkMode: 'class'` configuration.
- Consolidated `#0b0f17` into `--color-surface: 11 15 23` in `styles.css` with Tailwind `<alpha-value>` support, and aligned base text color to `#f1f5f9`.
- Replaced custom `.fd-*` classes in `styles.css` with Tailwind utilities in `app.js` (keeping `.no-scrollbar`).
- Removed legacy `-webkit-overflow-scrolling` and `-ms-overflow-style` rules, added `safe-area-inset-*` handling for `viewport-fit=cover`, and added trailing newlines to `index.html` and `styles.css`.
