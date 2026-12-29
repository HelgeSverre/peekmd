import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { tmpdir } from "os";
import { parseArgs } from "../src/cli.ts";
import * as publicApi from "../src/index.ts";
import pkg from "../package.json";

const CLI_PATH = resolve(__dirname, "../src/cli.ts");

describe("parseArgs", () => {
  test("parses file positional argument", () => {
    expect(parseArgs(["README.md"], {})).toEqual({
      file: "README.md",
      noOpen: false,
      showVersion: false,
      showHelp: false,
    });
  });

  test("parses version and help flags", () => {
    expect(parseArgs(["--version"], {}).showVersion).toBe(true);
    expect(parseArgs(["-v"], {}).showVersion).toBe(true);
    expect(parseArgs(["--help"], {}).showHelp).toBe(true);
    expect(parseArgs(["-h"], {}).showHelp).toBe(true);
  });

  test("parses --no-open, --no-browser, and CI=true", () => {
    expect(parseArgs(["--no-open", "README.md"], {}).noOpen).toBe(true);
    expect(parseArgs(["--no-browser", "README.md"], {}).noOpen).toBe(true);
    expect(parseArgs(["README.md"], { CI: "true" }).noOpen).toBe(true);
  });

  test("parses port flag forms and validates range", () => {
    expect(parseArgs(["-p", "8080", "README.md"], {}).port).toBe(8080);
    expect(parseArgs(["--port", "4000", "README.md"], {}).port).toBe(4000);
    expect(parseArgs(["--port=0", "README.md"], {}).port).toBe(0);
    expect(parseArgs(["--port", "abc", "README.md"], {}).error).toContain(
      "Invalid port",
    );
    expect(parseArgs(["--port", "70000", "README.md"], {}).error).toContain(
      "between 0 and 65535",
    );
    expect(parseArgs(["--port"], {}).error).toContain("Invalid port");
  });

  test("supports -- separator for files starting with dash", () => {
    expect(parseArgs(["--", "-weird.md"], {}).file).toBe("-weird.md");
  });

  test("reports unknown options", () => {
    expect(parseArgs(["--unknown", "README.md"], {}).error).toBe(
      "Unknown option: --unknown",
    );
  });
});

describe("public API module import", () => {
  test("importing src/index.ts does not execute CLI main or exit", () => {
    expect(typeof publicApi.renderMarkdown).toBe("function");
    expect(typeof publicApi.createServer).toBe("function");
    expect(typeof publicApi.main).toBe("function");
  });
});

describe("CLI subprocess", () => {
  let tempDir: string;

  beforeAll(() => {
    tempDir = mkdtempSync(join(tmpdir(), "peekmd-cli-"));
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test("prints version with --version", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "--version"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stdout = (await new Response(proc.stdout).text()).trim();

    expect(exitCode).toBe(0);
    expect(stdout).toBe(pkg.version);
  });

  test("prints help with --help", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "--help"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(0);
    expect(stdout).toContain("Usage: peekmd");
    expect(stdout).toContain("--port");
    expect(stdout).toContain("--no-open");
  });

  test("shows usage when no arguments provided", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();

    expect(exitCode).toBe(1);
    expect(stdout).toContain("Usage: peekmd");
  });

  test("errors on unknown option", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "--bogus"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).toBe(1);
    expect(stderr).toContain("Unknown option: --bogus");
  });

  test("errors on non-existent file", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, "/nonexistent/file.md"], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).toBe(1);
    expect(stderr).toContain("File not found");
  });

  test("errors cleanly when given a directory", async () => {
    const proc = Bun.spawn(["bun", CLI_PATH, tempDir], {
      stdout: "pipe",
      stderr: "pipe",
    });

    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).toBe(1);
    expect(stderr).toContain("Path is a directory");
  });

  test("warns on non-markdown file extension and exits cleanly on SIGTERM", async () => {
    const tempFile = join(tempDir, "notes.txt");
    writeFileSync(tempFile, "# Test content");

    const proc = Bun.spawn(
      ["bun", CLI_PATH, tempFile, "--no-open", "--port", "0"],
      {
        stdout: "pipe",
        stderr: "pipe",
      },
    );

    const reader = proc.stdout.getReader();
    let stdout = "";
    const decoder = new TextDecoder();
    while (!stdout.includes("Press Ctrl+C to stop the server.")) {
      const { value, done } = await reader.read();
      if (done) break;
      stdout += decoder.decode(value, { stream: true });
    }
    reader.releaseLock();

    proc.kill("SIGTERM");
    const exitCode = await proc.exited;
    const stderr = await new Response(proc.stderr).text();

    expect(exitCode).toBe(0);
    expect(stdout).toContain("Web UI:");
    expect(stderr).toContain("may not be a markdown file");
  });
});
