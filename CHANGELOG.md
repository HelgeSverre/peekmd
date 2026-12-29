# Changelog

## [2.3.0] - 2026-12-29

### Added

- `-p` / `--port <port>` CLI flag to specify a custom listen port (including `0` for an ephemeral port)
- `--` option terminator support and validation for unknown CLI flags and directory arguments
- Support for GitHub's `#gh-dark-mode-only` and `#gh-light-mode-only` image fragments
- Deduplicated heading anchor slugs (`#usage`, `#usage-1`, ...) matching GitHub behavior
- Ordered task list support (`1. [x] Done`)
- `typecheck` npm script and CI check
- Comprehensive unit and integration tests for plugins, WebSocket live reload, watcher, HTML escaping, path security, and CLI

### Changed

- Toned down borders on the header search input and dark/light mode toggle button
- Removed unused legacy files (`template.html`, `avatar.png`) and cleaned up `bunfig.toml`
- Updated `README.md`, `CLAUDE.md`, shell completions, and preview screenshots

### Fixed

- Include `src/template/styles.css` (and `completions/`) in published npm package files (was accidentally excluded in v2.2.0)
- Guard CLI entry point with `import.meta.main` so importing the `peekmd` library API no longer triggers `main()`
- Fix Mermaid diagrams breaking with syntax errors when toggling dark mode (preserve original diagram source before rendering and use `textContent`)
- Escape HTML inside Mermaid blocks, template metadata, file tree names, and inline JSON `<script id="raw-content">` (preventing `</script>` breakout)
- Fix clicking the copy button inside `<summary>` accidentally toggling the file tree open/closed
- Fix local asset resolution for files outside `cwd`, parent-relative paths inside `cwd`, and filenames containing `..`, while blocking sibling-prefix and symlink escapes
- Change local asset `Cache-Control` from 1 year to `no-cache` so updated images reload immediately
- Close the file watcher on server auto-close, respect active multi-tab WebSocket connections, and handle `SIGINT`/`SIGTERM` cleanly
- Fix `processAlerts` title capitalization for lowercase alerts, empty `<p>` removal, and nested blockquotes
- Fix visual test harness toggling dark mode back to light mode on desktop/tablet
- Restore `[data-tooltip]` CSS styles and keep dark mode toggle accessible on mobile viewports

### Performance

- Reuse a singleton `markdown-it` parser and memoize rendered markdown per content version
- Skip `highlight.js` auto-detection on unlabeled code blocks (matching GitHub plain code block rendering)
- Load Mermaid from CDN only when the document contains Mermaid diagrams
- Read only depth 1 for the displayed file tree (sorted folders-first, excluding `.git` and `.DS_Store`)
- Remove regressed universal `*` CSS transition delay and add head script to prevent dark-mode FOUC

## [2.2.0] - 2026-08-02

### Added

- Live reload on save with WebSocket file watching (`src/utils/watcher.ts`)
- `--no-open`, `--no-browser`, and `-h` / `--help` CLI flags (plus automatic `--no-open` when `CI=true`)
- Shell completions for Zsh, Bash, and Fish (`completions/`)
- `data-testid` attributes for test stability

### Changed

- Upgraded to `markdown-it` 15 and TypeScript 7
- Visual overhaul to match 2026 GitHub design
- Embedded `styles.css` directly via text import and extracted SVG icons to `src/template/icons.ts`
- Removed custom strikethrough plugin in favor of `markdown-it`'s built-in GFM strikethrough

## [2.1.1] - 2026-01-21

### Added

- Copy-to-clipboard button to copy raw markdown source with toast notification

## [2.1.0] - 2026-01-21

### Added

- `--version` / `-v` flag to display version
- Auto port selection when default port 3456 is in use (uses `get-port`)
- File tree collapse state persistence (remembers open/closed folders)
- CSS tooltips on file tree items

### Fixed

- Add ping endpoint to keep server alive on page refresh
- Simplify absolute path handling in asset resolver
- Remove misleading "Press ESC to close" message (ESC doesn't work in browser tabs)
- Remove dead ESC keydown handler code

### Performance

- Instant theme switching (removed universal transition delay)

## [2.0.0] - 2026-01-20

### Added

- Visual regression testing with Playwright
  - Baseline comparison tests for light and dark modes
  - Multiple viewport support (desktop, tablet, mobile)
  - GitHub gist comparison tests
  - Automatic diff image generation on failures
- GitHub Actions CI workflow for visual tests
- Font loading wait for consistent screenshot rendering
- New test commands: `bun run test:visual`, `bun run test:visual:update`, `bun run test:visual:local`

### Changed

- Restructured project with `src/` and `tests/` directories
- Refactored visual tests with parameterized helpers to reduce duplication
- Enhanced failure output with actual image saving and dimension info
- Added retry logic for flaky network-dependent tests

## [1.1.0] - 2026-01-15

### Added

- Mermaid diagram rendering support with dark mode
- Dark mode toggle in the UI
- Enhanced styling for GitHub-like appearance

### Changed

- Replaced dynamic file tree with GitHub-style file listing
- Updated to Bun-native distribution model

## [1.0.0] - 2026-01-01

### Added

- GitHub-style markdown preview in your default browser
- GitHub Flavored Markdown (GFM) support
- Syntax highlighting for code blocks via highlight.js
- GitHub-style alerts (`[!NOTE]`, `[!TIP]`, `[!WARNING]`, `[!IMPORTANT]`, `[!CAUTION]`)
- Task lists with checkboxes
- Footnotes
- Strikethrough text
- Anchor links on headings
- File tree sidebar
- Local image proxying for relative paths
- Auto-close server when browser tab closes
- Cross-platform support (macOS, Windows, Linux)
