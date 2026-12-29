import { test, expect, describe, beforeAll, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import {
  formatSize,
  getFileTree,
  renderFileTree,
  type FileNode,
} from "../../src/utils/file-tree.ts";

describe("formatSize", () => {
  test("formats bytes", () => {
    expect(formatSize(100)).toBe("100 B");
    expect(formatSize(500)).toBe("500 B");
  });

  test("formats kilobytes", () => {
    expect(formatSize(1024)).toBe("1.0 KB");
    expect(formatSize(2048)).toBe("2.0 KB");
    expect(formatSize(1536)).toBe("1.5 KB");
  });

  test("formats megabytes", () => {
    expect(formatSize(1024 * 1024)).toBe("1.0 MB");
    expect(formatSize(2 * 1024 * 1024)).toBe("2.0 MB");
    expect(formatSize(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });
});

describe("getFileTree", () => {
  let tempDir: string;

  beforeAll(() => {
    tempDir = mkdtempSync(join(tmpdir(), "peekmd-tree-"));
    mkdirSync(join(tempDir, "zebra"));
    mkdirSync(join(tempDir, "alpha"));
    mkdirSync(join(tempDir, ".git"));
    writeFileSync(join(tempDir, ".DS_Store"), "junk");
    writeFileSync(join(tempDir, "README.md"), "# Hi");
    writeFileSync(join(tempDir, "a-file.txt"), "hello");
    writeFileSync(join(tempDir, "alpha", "nested.md"), "nested");
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test("sorts folders before files alphabetically and excludes .git and .DS_Store", () => {
    const tree = getFileTree(tempDir, 1);
    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual([
      "folder:alpha",
      "folder:zebra",
      "file:a-file.txt",
      "file:README.md",
    ]);
  });

  test("populates nested children when maxDepth > 1", () => {
    const tree = getFileTree(tempDir, 2);
    const alpha = tree.find((n) => n.name === "alpha");
    expect(alpha?.children?.map((c) => c.name)).toEqual(["nested.md"]);
  });

  test("respects max depth", () => {
    expect(getFileTree(tempDir, 0)).toEqual([]);
  });

  test("returns empty array for non-existent directory", () => {
    expect(getFileTree("/non/existent/path", 1)).toEqual([]);
  });

  test("limits items per directory to 20", () => {
    const manyDir = mkdtempSync(join(tmpdir(), "peekmd-many-"));
    try {
      for (let i = 0; i < 25; i++) {
        writeFileSync(join(manyDir, `file-${String(i).padStart(2, "0")}.txt`), "x");
      }
      expect(getFileTree(manyDir, 1).length).toBe(20);
    } finally {
      rmSync(manyDir, { recursive: true, force: true });
    }
  });
});

describe("renderFileTree", () => {
  test("renders empty tree", () => {
    const output = renderFileTree([]);

    expect(output).toContain("<table");
    expect(output).toContain("</table>");
  });

  test("renders file nodes", () => {
    const nodes: FileNode[] = [
      { name: "test.md", type: "file", size: "1.0 KB" },
    ];
    const output = renderFileTree(nodes);

    expect(output).toContain("test.md");
    expect(output).toContain("1.0 KB");
  });

  test("renders folder nodes", () => {
    const nodes: FileNode[] = [{ name: "src", type: "folder", children: [] }];
    const output = renderFileTree(nodes);

    expect(output).toContain("src");
    expect(output).toContain("octicon-file-directory-fill");
  });

  test("generates correct row IDs", () => {
    const nodes: FileNode[] = [
      { name: "file1.md", type: "file" },
      { name: "file2.md", type: "file" },
    ];
    const output = renderFileTree(nodes);

    expect(output).toContain('id="folder-row-0"');
    expect(output).toContain('id="folder-row-1"');
  });

  test("escapes HTML special characters in filenames", () => {
    const nodes: FileNode[] = [
      { name: '<img src=x onerror="alert(1)">.md', type: "file", size: "10 B" },
    ];
    const output = renderFileTree(nodes);

    expect(output).not.toContain("<img src=x");
    expect(output).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;.md");
  });
});
