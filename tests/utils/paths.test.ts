import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import {
  getDirName,
  getRelativePath,
  getFilename,
  isMarkdownFile,
  getContentType,
  resolveAssetPath,
} from "../../src/utils/paths.ts";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
  symlinkSync,
} from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("getDirName", () => {
  test("extracts directory name from path", () => {
    expect(getDirName("/Users/test/project/README.md")).toBe("project");
  });

  test("returns default for root path", () => {
    expect(getDirName("/README.md")).toBe("peekmd");
  });
});

describe("getRelativePath", () => {
  test("returns directory path", () => {
    expect(getRelativePath("src/components/Button.tsx")).toBe("src/components");
  });

  test("returns empty string for current directory", () => {
    expect(getRelativePath("README.md")).toBe("");
  });

  test("returns empty string for files outside cwd", () => {
    expect(getRelativePath("/tmp/elsewhere/README.md")).toBe("");
  });
});

describe("getFilename", () => {
  test("extracts filename from path", () => {
    expect(getFilename("/path/to/file.md")).toBe("file.md");
  });

  test("returns input if no path separator", () => {
    expect(getFilename("file.md")).toBe("file.md");
  });
});

describe("isMarkdownFile", () => {
  test("returns true for .md files", () => {
    expect(isMarkdownFile("README.md")).toBe(true);
  });

  test("returns true for .markdown files", () => {
    expect(isMarkdownFile("doc.markdown")).toBe(true);
  });

  test("returns true for .mdown files", () => {
    expect(isMarkdownFile("doc.mdown")).toBe(true);
  });

  test("returns false for other extensions", () => {
    expect(isMarkdownFile("script.js")).toBe(false);
    expect(isMarkdownFile("style.css")).toBe(false);
    expect(isMarkdownFile("image.png")).toBe(false);
  });

  test("is case insensitive", () => {
    expect(isMarkdownFile("README.MD")).toBe(true);
  });
});

describe("getContentType", () => {
  test("returns correct content type for images", () => {
    expect(getContentType("image.png")).toBe("image/png");
    expect(getContentType("image.jpg")).toBe("image/jpeg");
    expect(getContentType("image.jpeg")).toBe("image/jpeg");
    expect(getContentType("image.gif")).toBe("image/gif");
    expect(getContentType("image.svg")).toBe("image/svg+xml");
    expect(getContentType("image.webp")).toBe("image/webp");
    expect(getContentType("image.avif")).toBe("image/avif");
  });

  test("returns correct content type for web files", () => {
    expect(getContentType("page.html")).toBe("text/html");
    expect(getContentType("style.css")).toBe("text/css");
    expect(getContentType("script.js")).toBe("application/javascript");
    expect(getContentType("data.json")).toBe("application/json");
    expect(getContentType("readme.md")).toBe("text/markdown");
    expect(getContentType("notes.txt")).toBe("text/plain");
  });

  test("returns octet-stream for unknown types", () => {
    expect(getContentType("file.xyz")).toBe("application/octet-stream");
  });
});

describe("resolveAssetPath", () => {
  let rootTmp: string;
  let repoDir: string;
  let docsDir: string;
  let assetsDir: string;
  let siblingSecretDir: string;
  let externalDir: string;

  beforeAll(() => {
    rootTmp = mkdtempSync(join(tmpdir(), "peekmd-paths-"));
    repoDir = join(rootTmp, "repo");
    docsDir = join(repoDir, "docs");
    assetsDir = join(repoDir, "assets");
    siblingSecretDir = join(rootTmp, "repo-secret");
    externalDir = join(rootTmp, "external");

    mkdirSync(docsDir, { recursive: true });
    mkdirSync(assetsDir, { recursive: true });
    mkdirSync(siblingSecretDir, { recursive: true });
    mkdirSync(externalDir, { recursive: true });

    writeFileSync(join(docsDir, "local.png"), "local");
    writeFileSync(join(docsDir, "foo..bar.png"), "double-dot-name");
    writeFileSync(join(assetsDir, "logo.png"), "logo");
    writeFileSync(join(siblingSecretDir, "secret.png"), "secret");
    writeFileSync(join(externalDir, "diagram.png"), "diagram");

    symlinkSync(
      join(siblingSecretDir, "secret.png"),
      join(docsDir, "escape-link.png"),
    );
  });

  afterAll(() => {
    rmSync(rootTmp, { recursive: true, force: true });
  });

  test("resolves relative path in markdown directory", () => {
    expect(resolveAssetPath("local.png", docsDir, repoDir)).toBe(
      join(docsDir, "local.png"),
    );
  });

  test("resolves relative path when markdownDir is outside cwd", () => {
    expect(resolveAssetPath("./diagram.png", externalDir, repoDir)).toBe(
      join(externalDir, "diagram.png"),
    );
  });

  test("allows parent-relative asset inside cwd", () => {
    expect(resolveAssetPath("../assets/logo.png", docsDir, repoDir)).toBe(
      join(assetsDir, "logo.png"),
    );
  });

  test("allows filenames containing consecutive dots", () => {
    expect(resolveAssetPath("foo..bar.png", docsDir, repoDir)).toBe(
      join(docsDir, "foo..bar.png"),
    );
  });

  test("supports repo-root-relative absolute image paths", () => {
    expect(resolveAssetPath("/assets/logo.png", docsDir, repoDir)).toBe(
      join(assetsDir, "logo.png"),
    );
  });

  test("blocks directory traversal outside cwd and markdownDir", () => {
    expect(resolveAssetPath("../../../etc/passwd", docsDir, repoDir)).toBeNull();
    expect(
      resolveAssetPath("../../repo-secret/secret.png", docsDir, repoDir),
    ).toBeNull();
  });

  test("blocks sibling directory prefix bypass", () => {
    expect(
      resolveAssetPath(
        join(siblingSecretDir, "secret.png"),
        docsDir,
        repoDir,
      ),
    ).toBeNull();
  });

  test("blocks symlink escape outside allowed directories", () => {
    expect(resolveAssetPath("escape-link.png", docsDir, repoDir)).toBeNull();
  });

  test("rejects directories, null bytes, and empty paths", () => {
    expect(resolveAssetPath(".", docsDir, repoDir)).toBeNull();
    expect(resolveAssetPath("", docsDir, repoDir)).toBeNull();
    expect(resolveAssetPath("local.png\0.jpg", docsDir, repoDir)).toBeNull();
  });

  test("returns null for non-existent files", () => {
    expect(resolveAssetPath("nonexistent.png", docsDir, repoDir)).toBeNull();
  });
});
