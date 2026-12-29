#!/usr/bin/env bun
import { existsSync, statSync } from "fs";
import { dirname, resolve } from "path";
import { createServer, type ServerState } from "./server/index.ts";
import { openBrowser } from "./utils/browser.ts";
import {
  getDirName,
  getRelativePath,
  getFilename,
  isMarkdownFile,
} from "./utils/paths.ts";
import pkg from "../package.json";

export interface ParsedCliArgs {
  file?: string;
  port?: number;
  noOpen: boolean;
  showVersion: boolean;
  showHelp: boolean;
  error?: string;
}

export function parseArgs(
  args: string[],
  env: Record<string, string | undefined> = process.env,
): ParsedCliArgs {
  const result: ParsedCliArgs = {
    noOpen: env.CI === "true",
    showVersion: false,
    showHelp: false,
  };

  let positionalOnly = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;

    if (positionalOnly) {
      if (!result.file) result.file = arg;
      continue;
    }

    if (arg === "--") {
      positionalOnly = true;
      continue;
    }

    if (arg === "-v" || arg === "--version") {
      result.showVersion = true;
      return result;
    }

    if (arg === "-h" || arg === "--help") {
      result.showHelp = true;
      return result;
    }

    if (arg === "--no-open" || arg === "--no-browser") {
      result.noOpen = true;
      continue;
    }

    if (arg === "-p" || arg === "--port" || arg.startsWith("--port=")) {
      const rawPort = arg.startsWith("--port=")
        ? arg.slice("--port=".length)
        : args[++i];
      if (!rawPort || !/^\d+$/.test(rawPort)) {
        result.error = `Invalid port: ${rawPort ?? "(missing)"}`;
        return result;
      }
      const parsedPort = Number(rawPort);
      if (parsedPort < 0 || parsedPort > 65535) {
        result.error = `Port must be between 0 and 65535: ${rawPort}`;
        return result;
      }
      result.port = parsedPort;
      continue;
    }

    if (arg.startsWith("-")) {
      result.error = `Unknown option: ${arg}`;
      return result;
    }

    if (!result.file) {
      result.file = arg;
    }
  }

  return result;
}

function printHelp(): void {
  console.log("Usage: peekmd [options] <file.md>");
  console.log();
  console.log(
    "  Opens a GitHub-style preview of a markdown file in your default browser.",
  );
  console.log();
  console.log("Options:");
  console.log("  -p, --port <port>  Port to listen on (default: 3456)");
  console.log("  --no-open          Do not open the browser (server only)");
  console.log("  --no-browser       Alias for --no-open");
  console.log("  -v, --version      Print the version number");
  console.log("  -h, --help         Show this help");
  console.log();
  console.log("The file is watched and the preview live-reloads on save.");
}

export async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));

  if (parsed.showVersion) {
    console.log(pkg.version);
    process.exit(0);
  }

  if (parsed.showHelp) {
    printHelp();
    process.exit(0);
  }

  if (parsed.error) {
    console.error(`Error: ${parsed.error}`);
    console.error("Run 'peekmd --help' for usage information.");
    process.exit(1);
  }

  if (!parsed.file) {
    console.log("Usage: peekmd [options] <file.md>");
    console.log(
      "  Opens a GitHub-style preview of a markdown file in your default browser.",
    );
    process.exit(1);
  }

  const filePath = resolve(parsed.file);

  if (!existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }

  if (statSync(filePath).isDirectory()) {
    console.error(`Error: Path is a directory, not a file: ${filePath}`);
    process.exit(1);
  }

  if (!isMarkdownFile(filePath)) {
    console.warn(`Warning: File '${filePath}' may not be a markdown file.`);
  }

  const content = await Bun.file(filePath).text();
  const filename = getFilename(filePath);
  const repoName = getDirName(filePath);
  const dirPath = getRelativePath(filePath);
  const markdownDir = dirname(filePath);

  const state: ServerState = { server: null, isOpen: false };

  const { port, stop } = await createServer(
    {
      port: parsed.port ?? 3456,
      filePath,
      filename,
      content,
      repoName,
      dirPath,
      markdownDir,
      autoClose: !parsed.noOpen,
    },
    state,
  );

  const shutdown = () => {
    stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  const url = `http://localhost:${port}`;
  console.log(`Web UI:   ${url}`);
  console.log(`Markdown: ${filePath}`);
  console.log(`Watching: ${filePath} (live reload on save)`);

  if (parsed.noOpen) {
    console.log("Skipping browser open (--no-open or CI detected).");
    console.log("Press Ctrl+C to stop the server.");
    return;
  }

  await openBrowser(url);
  state.isOpen = true;
}

if (import.meta.main) {
  main().catch((err) => {
    console.error("Error:", err);
    process.exit(1);
  });
}
