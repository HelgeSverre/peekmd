# peekmd

A CLI tool that opens a GitHub-style preview of markdown files in your default browser with live reload on save.

## Commands

```sh
# Development - preview README.md
bun run dev

# Typecheck
bun run typecheck

# Build standalone binary (no Bun runtime required)
bun run compile

# Run unit & integration tests
bun run test

# Run tests with watch
bun run test:watch

# Run tests with coverage
bun run test:coverage

# Run visual regression tests
bun run test:visual

# Update visual baselines (after intentional UI changes)
bun run test:visual:update

# Run visual tests without GitHub gist comparison (faster)
bun run test:visual:local

# Manual testing with kitchen-sink file (all features)
bun run test:manual

# Format code
bun run format

# Run directly
bun run ./src/cli.ts <file.md>
```

## Project Structure

```
completions/
  _peekmd                # Zsh shell completion
  peekmd.bash            # Bash shell completion
  peekmd.fish            # Fish shell completion

src/
  cli.ts                 # CLI argument parsing & entry point
  index.ts               # Public API exports

  markdown/
    parser.ts            # markdown-it singleton, description & topic extraction
    plugins/
      alerts.ts          # [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]
      anchors.ts         # Heading anchor links with slug deduplication
      highlight.ts       # Syntax highlighting (explicit languages)
      mermaid.ts         # Mermaid diagram fenced block support
      tasks.ts           # Task list checkboxes (bullet & ordered)

  server/
    index.ts             # Bun.serve() HTTP + WebSocket live-reload server
    routes.ts            # Route handlers with per-content render caching
    assets.ts            # Local image asset proxy & URL rewriter

  template/
    html.ts              # HTML document template
    icons.ts             # Octicon SVG constants
    styles.ts            # Embedded CSS loader (imports styles.css as text)
    styles.css           # Source CSS (edit this)
    styles.d.ts          # Type declaration for CSS text import
    scripts.ts           # Client-side JS (theme init, dark toggle, copy, live reload, Mermaid)

  utils/
    browser.ts           # Cross-platform browser opening via Bun.spawn
    file-tree.ts         # Sorted GitHub-style directory listing
    html.ts              # HTML escaping & safe inline JSON serialization
    paths.ts             # Path resolution, containment checks, content-types
    watcher.ts           # Debounced parent-directory file watcher (atomic-save safe)

tests/
  cli.test.ts            # CLI argument parsing & subprocess tests
  markdown/*.test.ts     # Markdown parser & plugin tests
  server/*.test.ts       # Server, WebSocket live reload, routes & asset tests
  utils/*.test.ts        # Utility, watcher, HTML & path security tests
  fixtures/              # Test markdown files
  visual/                # Visual regression tests (Playwright + pixelmatch)
```

## Distribution

This package ships TypeScript source directly (no build step). Bun runs TypeScript natively.

- `bunx peekmd` - runs via Bun
- `bun run compile` - creates standalone binary (~60MB) that works without Bun installed

## Key Dependencies

- `markdown-it` - Markdown parser (CommonMark compliant, with built-in GFM strikethrough & tables)
- `markdown-it-footnote` - Footnote support
- `highlight.js` - Syntax highlighting for code blocks
- `get-port` - Auto port selection
- `mermaid` - Diagram rendering (loaded on demand from CDN only when diagrams exist)

## How It Works

1. Parses CLI options (`-p`/`--port`, `--no-open`/`--no-browser`, `-v`/`--version`, `-h`/`--help`) and reads the markdown file
2. Renders HTML via a cached `markdown-it` instance with syntax highlighting, alerts, task lists, footnotes, deduplicated anchors, and Mermaid fences
3. Starts a local `Bun.serve()` HTTP + WebSocket server (default port 3456, auto-selects if in use, or `0` for ephemeral)
4. Opens the preview in the default browser (unless `--no-open` or `CI=true`)
5. Watches the file's parent directory (surviving atomic saves) and sends `"reload"` over `/ws` whenever content changes
6. Proxies relative, parent-relative, and repo-root local image paths through `/__assets__/` with realpath containment checks and `Cache-Control: no-cache`
7. Auto-closes both the server and file watcher cleanly when the last browser tab closes (or on `SIGINT`/`SIGTERM`)

## Features

- GitHub Flavored Markdown (GFM)
- Live reload on save over WebSocket
- Syntax highlighting for labeled code blocks
- GitHub-style alerts (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`)
- Task lists with checkboxes (bullet, nested, and ordered)
- Strikethrough text and footnotes
- Deduplicated anchor links on headings
- Sorted file tree sidebar with collapse state persistence
- Copy raw markdown to clipboard
- On-demand Mermaid diagram rendering with dark mode re-rendering
- Dark mode with no-FOUC system preference detection and cross-tab sync
- `#gh-dark-mode-only` / `#gh-light-mode-only` image fragment support
- Custom port (`-p`/`--port`) and auto port fallback
- Shell completions (zsh, bash, fish)

---

## Bun Guidelines

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

### APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- `Bun.spawn` / `Bun.$` instead of `child_process` or `execa`.
