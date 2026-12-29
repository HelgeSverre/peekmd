import { test, expect, describe } from "bun:test";
import { resolve } from "path";
import {
  isAssetRequest,
  extractAssetPath,
  rewriteAssetUrls,
  serveAsset,
} from "../../src/server/assets.ts";

describe("isAssetRequest", () => {
  test("returns true for asset paths", () => {
    expect(isAssetRequest("/__assets__/image.png")).toBe(true);
    expect(isAssetRequest("/__assets__/./local.jpg")).toBe(true);
    expect(isAssetRequest("/__assets__/path/to/file.gif")).toBe(true);
  });

  test("returns false for non-asset paths", () => {
    expect(isAssetRequest("/")).toBe(false);
    expect(isAssetRequest("/close")).toBe(false);
    expect(isAssetRequest("/assets/image.png")).toBe(false);
  });
});

describe("extractAssetPath", () => {
  test("extracts asset path", () => {
    expect(extractAssetPath("/__assets__/image.png")).toBe("image.png");
    expect(extractAssetPath("/__assets__/./local.jpg")).toBe("./local.jpg");
  });

  test("decodes URL-encoded paths", () => {
    expect(extractAssetPath("/__assets__/path%20with%20spaces.png")).toBe(
      "path with spaces.png",
    );
    expect(extractAssetPath("/__assets__/.%2Fimage.png")).toBe("./image.png");
  });

  test("returns null on malformed URI encoding instead of throwing", () => {
    expect(extractAssetPath("/__assets__/%E0%A4%A")).toBeNull();
  });
});

describe("rewriteAssetUrls", () => {
  test("rewrites relative src paths", () => {
    const input = '<img src="./image.png">';
    const output = rewriteAssetUrls(input, "/path/to/md");

    expect(output).toContain("/__assets__/");
    expect(output).toContain(encodeURIComponent("./image.png"));
  });

  test("rewrites parent path references", () => {
    const input = '<img src="../assets/image.png">';
    const output = rewriteAssetUrls(input, "/path/to/md");

    expect(output).toContain("/__assets__/");
  });

  test("preserves GitHub theme fragments and query strings outside encoding", () => {
    const darkImg = '<img src="./logo-dark.png#gh-dark-mode-only" alt="Logo">';
    expect(rewriteAssetUrls(darkImg)).toBe(
      `<img src="/__assets__/${encodeURIComponent("./logo-dark.png")}#gh-dark-mode-only" alt="Logo">`,
    );

    const queryImg = '<img src="./pic.png?v=2">';
    expect(rewriteAssetUrls(queryImg)).toBe(
      `<img src="/__assets__/${encodeURIComponent("./pic.png")}?v=2">`,
    );
  });

  test("handles filenames with single quotes inside double-quoted src", () => {
    const input = `<img src="./it's-a-pic.png">`;
    const output = rewriteAssetUrls(input);
    expect(output).toBe(
      `<img src="/__assets__/${encodeURIComponent("./it's-a-pic.png")}">`,
    );
  });

  test("does not rewrite http, protocol-relative, data, or blob URLs", () => {
    for (const input of [
      '<img src="https://example.com/image.png">',
      '<img src="//cdn.example.com/image.png">',
      '<img src="data:image/png;base64,abc123">',
      '<img src="blob:https://example.com/uuid">',
    ]) {
      expect(rewriteAssetUrls(input)).toBe(input);
    }
  });

  test("preserves other img attributes", () => {
    const input = '<img src="./image.png" alt="Test" class="preview">';
    const output = rewriteAssetUrls(input, "/path/to/md");

    expect(output).toContain('alt="Test"');
    expect(output).toContain('class="preview"');
  });

  test("handles multiple images", () => {
    const input = '<img src="./a.png"><img src="./b.png">';
    const output = rewriteAssetUrls(input, "/path/to/md");

    expect(output).toContain(encodeURIComponent("./a.png"));
    expect(output).toContain(encodeURIComponent("./b.png"));
  });

  test("does not double-rewrite already proxied URLs", () => {
    const input = '<img src="/__assets__/%2E%2Fimage.png">';
    const output = rewriteAssetUrls(input, "/path/to/md");

    expect(output).toBe(input);
  });
});

describe("serveAsset", () => {
  test("serves existing file with no-cache header", async () => {
    const fixturesDir = resolve(__dirname, "../fixtures");
    const response = await serveAsset("basic.md", fixturesDir);

    expect(response).not.toBeNull();
    expect(response!.status).toBe(200);
    expect(response!.headers.get("Content-Type")).toBe("text/markdown");
    expect(response!.headers.get("Cache-Control")).toBe("no-cache");
    expect(await response!.text()).toContain("Basic Markdown");
  });

  test("returns 404 for missing file", async () => {
    const fixturesDir = resolve(__dirname, "../fixtures");
    const response = await serveAsset("does-not-exist.png", fixturesDir);

    expect(response!.status).toBe(404);
  });
});
