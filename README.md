# peekmd

[![npm version](https://img.shields.io/npm/v/peekmd.svg)](https://www.npmjs.com/package/peekmd)
[![npm downloads](https://img.shields.io/npm/dm/peekmd.svg)](https://www.npmjs.com/package/peekmd)
[![GitHub release](https://img.shields.io/github/v/release/HelgeSverre/peekmd)](https://github.com/HelgeSverre/peekmd/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

A CLI tool to preview markdown files with GitHub-style rendering and live reload in your browser.

| Light mode | Dark mode |
|---|---|
| ![Light mode](screenshots/light.png) | ![Dark mode](screenshots/dark.png) |

## Features

- **GitHub Flavored Markdown (GFM)** — tables, task lists (including nested and ordered), strikethrough, footnotes, and autolinks
- **Live reload on save** — watches your markdown file (including atomic editor saves) and reloads connected tabs over WebSocket
- **Syntax highlighting** — powered by `highlight.js` for fenced code blocks with a language tag
- **GitHub-style alerts** — `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, and `[!CAUTION]`
- **Mermaid diagrams** — flowcharts, sequence diagrams, pie charts, and more (loaded on demand when diagrams are present, with dark mode re-rendering)
- **Heading anchor links** — GitHub-style deduplicated slugs and hover anchors
- **File tree sidebar** — GitHub-style directory listing (folders first, sorted alphabetically) with persistent collapse state
- **Copy raw markdown** — one-click copy to clipboard with toast feedback
- **Local image proxying** — relative, parent-relative, and repo-root image paths work out of the box, including GitHub's `#gh-dark-mode-only` and `#gh-light-mode-only` fragments
- **Dark mode** — follows your OS preference with no white flash on load, manual toggle, and cross-tab sync
- **Zero-hassle local server** — custom port support with automatic fallback if in use, opens your default browser automatically, and shuts down cleanly when the last tab closes
- **Shell completions** — included for Zsh, Bash, and Fish
- **Cross-platform** — macOS, Linux, and Windows

## Requirements

**[Bun](https://bun.sh) is required** to run peekmd (unless you compile a standalone binary). Install it with:

```bash
curl -fsSL https://bun.sh/install | bash
```

## Installation

### Quick Run (no install)

```bash
# Using bunx (recommended)
bunx peekmd README.md

# Using npx (requires Bun in PATH)
npx peekmd README.md
```

### Global Installation

```bash
# Using bun (recommended)
bun install -g peekmd

# Using npm (requires Bun in PATH)
npm install -g peekmd
```

Then run from anywhere:

```bash
peekmd README.md
```

### Manual Installation (from source)

Clone the repository and install dependencies:

```bash
git clone https://github.com/HelgeSverre/peekmd.git
cd peekmd
bun install
```

#### Option A: Link for Development

Creates a symlink so you can run `peekmd` from anywhere (requires Bun in your PATH):

```bash
bun link
peekmd /path/to/file.md
```

To unlink later:

```bash
bun unlink peekmd
```

#### Option B: Build Standalone Binary

Creates a self-contained executable that works without Bun installed at runtime:

```bash
bun run compile
```

Move the generated `peekmd` binary to your PATH:

```bash
# macOS/Linux
sudo mv peekmd /usr/local/bin/

# Or add to your local bin
mv peekmd ~/.local/bin/
```

## Usage

```bash
# Preview a markdown file
peekmd README.md

# Preview a file in a subdirectory or anywhere on disk
peekmd docs/guide.md
peekmd /path/to/file.md

# Use a specific port (0 picks a random available port)
peekmd -p 8080 README.md

# Run the server without opening a browser
peekmd --no-open README.md

# Preview a file whose name starts with a dash
peekmd -- -notes.md

# Show help or version
peekmd --help
peekmd --version
```

### Options

| Flag | Description |
|---|---|
| `-p, --port <port>` | Port to listen on (default: `3456`; auto-selects another port if in use) |
| `--no-open`, `--no-browser` | Start the preview server without opening a browser (auto-enabled when `CI=true`) |
| `-v, --version` | Print the version number |
| `-h, --help` | Show usage help |

## Shell Completions

Completion scripts are provided in [`completions/`](completions/):

- **Zsh** — copy `completions/_peekmd` to a directory in your `$fpath` (e.g. `~/.zfunc/_peekmd`) and reload completions (`compinit`).
- **Bash** — source `completions/peekmd.bash` in `~/.bashrc` or copy it to `/etc/bash_completion.d/peekmd`.
- **Fish** — copy `completions/peekmd.fish` to `~/.config/fish/completions/peekmd.fish`.

## How It Works

1. Reads the target markdown file and renders it to HTML with `markdown-it`, `highlight.js`, alerts, task lists, footnotes, deduplicated heading anchors, and Mermaid support
2. Builds a sorted, GitHub-style file listing of the markdown file's directory (up to 20 entries, excluding `.git` and `.DS_Store`)
3. Extracts a description from the first text paragraph (skipping frontmatter, badges, and code blocks) for the sidebar
4. Starts a local `Bun.serve()` server (default port `3456`, falling back automatically if busy) and opens the URL in your default browser
5. Proxies local images through `/__assets__/` with strict directory-containment checks and `Cache-Control: no-cache` so updated images always show immediately
6. Watches the file's parent directory (surviving atomic editor saves) and broadcasts reload events over WebSocket when the file content changes
7. Shuts down the server and file watcher cleanly once the last browser tab closes (or on `Ctrl+C` in `--no-open` mode)

## Development

```bash
# Run in development mode (previews README.md)
bun run dev

# Typecheck with TypeScript
bun run typecheck

# Format code
bun run format

# Build standalone binary
bun run compile
```

## Testing

```bash
# Run unit and integration tests
bun run test

# Run tests with watch mode
bun run test:watch

# Run tests with coverage
bun run test:coverage

# Run visual regression tests (requires Playwright Chromium)
bun run test:visual

# Run visual tests without live GitHub Gist comparison (faster)
bun run test:visual:local

# Update visual baselines after intentional UI changes
bun run test:visual:update

# Manual preview with the kitchen-sink fixture
bun run test:manual
```

Visual regression tests use Playwright to capture screenshots across multiple viewports (desktop, tablet, mobile) and color modes (light, dark), then compare against baseline images using `pixelmatch`.

## Troubleshooting

### "bun: command not found"

Bun is not installed or not in your PATH. Install it:

```bash
curl -fsSL https://bun.sh/install | bash
```

Then restart your terminal or reload your shell profile:

```bash
source ~/.bashrc  # or ~/.zshrc
```

### "ReferenceError: Bun is not defined"

You're running with Node.js instead of Bun. Make sure Bun is installed and up to date:

```bash
bun install -g peekmd@latest
```

If running from source, ensure `src/cli.ts` has `#!/usr/bin/env bun` on the first line and run it with `bun run ./src/cli.ts <file.md>`.

## License

[MIT](LICENSE)
