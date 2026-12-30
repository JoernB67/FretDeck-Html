# Changelog

All notable changes to FretDeck are documented in this file.

## Unreleased

## 2026-12-30 — v2.2.0 (Batch 2: Version Badge, Comment Images, BPM Lookup & Stage Tempo)

### Added
- **Visible version badge & cache-busting**: added `v2.2.0` next to `FretDeck` in the top header (`APP_VERSION`) and appended `?v=2.2.0` to `./styles.css` and `./app.js` in `index.html` so browsers load fresh builds automatically after each deploy.
- **Paste & drag images in Comments (`LyricsCommentsSplit`)**: paste images directly into the Comments box (`Cmd+V` / `Ctrl+V`) or attach via `+ Img`, drag/reposition with mouse or touch (`Pointer Events`), resize (`−` / `+`), zoom (`⤢`), or remove (`✕`). Persists per song in `commentImages` (percentage coordinates survive iPad rotation).
- **Get BPM from web in `SongEditorModal`**: queries Deezer JSONP for track BPM with clean timeout/fallback, plus a **Tap** tempo calculator and **Search BPM** Google link.
- **Interactive flashing + sound BPM button in Stage Mode (`StageTempoButton`)**: clicking the BPM button toggles a Web Audio metronome click (accented beat 1) with a bright flashing beat pulse right in the Stage Mode top bar.

## 2026-12-30 — Batch 1: Pedals, Compact Headers, Scroll Speed & Save Picker

### Added
- **Expanded pedal library (14 pedals total)**: added Compressor, Clean Boost, Graphic EQ, Tremolo, Vintage Phaser, Jet Flanger, Octaver, and Noise Gate alongside the existing 6 pedals.
- **Inline Library pedal adder (`LibraryPedalAdder`)**: each Library song card now includes a compact dropdown + `Add` button to add up to 4 pedals directly without opening Edit.
- **Adjustable Auto-Scroll speed (`ScrollSpeedControl`)**: added `−` / `+` speed controls (`1x`–`10x`) with smooth float-accumulated scrolling in both **Practice Mode** and **Stage Mode**.
- **Desktop Chrome/Edge folder picker on export**: uses `window.showSaveFilePicker` when supported so users can browse directly to a specific folder (including Google Drive desktop folders), falling back gracefully on iPadOS Safari.

### Changed
- **Compact single-line header in Practice Mode & Stage Mode**: moved the guitar icon and song title into the single control bar alongside Prev/Next, font size, Auto-Scroll/speed, and Metronome/Edit, increasing scrollable song space to `70vh`.
- **Stacked Import/Export buttons** in the top header bar.
- **Export modal wording**: renamed `"Download JSON"` button to `"Save to..."` and updated helper text.

## 2026-12-28 — Realistic Icons, Song Headers & Pedal Popup Editor

### Added
- **Upgraded realistic `GuitarSVG` & `PedalSVG` artwork**: added neck, frets, tuners, strings, shading gloss, pickups/soundholes, pickguards, f-holes (Gretsch), sunburst gradient (Telecaster), binding (Les Paul), and live-rotating knob pointers + side jacks/beveled footswitches on pedals.
- **Per-song pedal selection (up to 4) & popup editor (`PedalSettingsModal`)**:
  - Select up to 4 pedals per song inside `SongEditorModal`.
  - Selected pedals render as clickable icons on each Library song tile and in the Practice/Stage Mode song header row.
  - Clicking any pedal icon opens a popup to toggle Active/Bypassed, tweak each knob slider (with live SVG knob rotation), reset to Rig Ref defaults, remove from song, and save back to `localStorage`.
  - Added backwards-compatible `selectedPedals` normalization (automatically derived from active `pedalSettings` for older backups/`localStorage` songs).

### Changed
- **Distinctive song headers in Practice & Stage Mode (`SongHeaderMeta`)**: framed larger song guitar icon plus color-coded pills for Guitar, Amp Preset, Tuning, Capo (`Capo N` amber / `No Capo` muted), Tronical bank (with indicator dot), BPM (Stage Mode), and clickable pedal icons.

## 2026-12-28 — Guitars Catalog, Icons & Capo Position

### Added
- **Guitar catalog in Rig Ref**: add/remove guitars with selectable body shape and finish color (persisted in `fretdeck_guitars` and included in JSON backups; existing backups without `guitars` remain compatible).
- **Custom guitar SVG icons**: distinct silhouettes and requested finishes — `Stratocaster` (blue), `Les Paul` (black), `Gretsch` (green with f-holes), `Telecaster` (sunburst radial gradient), and `Acoustic` (yellow).
- **Guitar icon in Practice & Stage Mode**: displays each song's matching guitar icon next to the title at the top of Practice Mode and Stage Mode (along with a capo indicator when `capo > 0`).
- **Capo Position field in `SongEditorModal`**: replaced the redundant `Custom Bank / Slot Tag` field with a labeled `Capo Position` (`0`–`12`) input.

### Changed
- Renamed `Hollowbody` to `Gretsch` across default guitars and normalized legacy `'Hollowbody'` entries automatically on load, import, and save.
- Added `Telecaster` (sunburst) to the default guitar list.

## 2026-12-28 — Tuning Presets, Practice Auto-Scroll & UI Fixes

### Added
- **Auto-Scroll in Practice Mode**: added an `Auto-Scroll` / `Scrolling` toggle in Practice Mode inside a `62vh` scrollable pane (matching Stage Mode) so Lyrics and Comments scroll together at the same speed.
- **Tronical `TUNING_BANKS` dropdown (`TuningSelect`)**: replaced the static tuning pill on Library song cards and the free-text tuning input in `SongEditorModal` with a grouped dropdown of Red and Green preset bank tunings (`standard`, `DADGAD`, `whole step`, `drop D`, `E flat`, `double drop D`, `open E`, `open A`, `open D`, `open G`, `dobro`, `all 4ths`). Picking a preset also syncs `tronicalBank` and `tronicalSlot` (`E`/`A`/`D`/`G`/`B`/`e`), while preserving any existing custom tuning value.

### Changed
- **Top-bar data source indicator**: removed the path/label prefix so only the filename is shown with wider max width (full path label remains in the hover tooltip).

### Fixed
- **Video link URL overflow in `SongEditorModal`**: fixed long URLs overlapping the `Remove` button by making the link row flex with proper truncation (`min-w-0 flex-1 truncate`).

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
