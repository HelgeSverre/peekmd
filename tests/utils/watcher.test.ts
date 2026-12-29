import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, renameSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { watchFile } from "../../src/utils/watcher.ts";

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 2000,
): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return true;
    await Bun.sleep(25);
  }
  return false;
}

describe("watchFile", () => {
  let tempDir: string;
  let targetFile: string;

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "peekmd-watch-"));
    targetFile = join(tempDir, "README.md");
    writeFileSync(targetFile, "# Initial");
    // Allow macOS FSEvents to flush the initial file-creation event before attaching watchers
    await Bun.sleep(150);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test("calls onChange when the watched file is modified (debounced)", async () => {
    let calls = 0;
    const unwatch = watchFile(
      targetFile,
      () => {
        calls++;
      },
      60,
    );

    try {
      await Bun.sleep(30);
      writeFileSync(targetFile, "# Edit 1");
      writeFileSync(targetFile, "# Edit 2");

      expect(await waitFor(() => calls >= 1)).toBe(true);
      await Bun.sleep(150);
      expect(calls).toBe(1);
    } finally {
      unwatch();
    }
  });

  test("continues watching across atomic saves (temp file + rename)", async () => {
    let calls = 0;
    const unwatch = watchFile(
      targetFile,
      () => {
        calls++;
      },
      50,
    );

    try {
      await Bun.sleep(30);
      const swapFile = join(tempDir, ".README.md.tmp");
      writeFileSync(swapFile, "# Atomic save");
      renameSync(swapFile, targetFile);

      expect(await waitFor(() => calls >= 1)).toBe(true);
    } finally {
      unwatch();
    }
  });

  test("ignores edits to unrelated files in the same directory", async () => {
    let calls = 0;
    const unwatch = watchFile(
      targetFile,
      () => {
        calls++;
      },
      40,
    );

    try {
      await Bun.sleep(30);
      writeFileSync(join(tempDir, "OTHER.md"), "# Other");
      await Bun.sleep(150);
      expect(calls).toBe(0);
    } finally {
      unwatch();
    }
  });

  test("unwatch is idempotent and stops notifications", async () => {
    let calls = 0;
    const unwatch = watchFile(
      targetFile,
      () => {
        calls++;
      },
      40,
    );

    unwatch();
    unwatch();

    writeFileSync(targetFile, "# After unwatch");
    await Bun.sleep(120);
    expect(calls).toBe(0);
  });

  test("returns no-op cleanup for nonexistent path without throwing", () => {
    const unwatch = watchFile("/nonexistent/dir/file.md", () => {});
    expect(() => unwatch()).not.toThrow();
  });
});
